import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import AuditLog from "../models/auditLogModel.js";
import Appointment from "../models/appointmentModel.js";
import Vaccination from "../models/vaccinationModel.js";
import Visit from "../models/visitModel.js";
import ServiceItem from "../models/serviceItemModel.js";
import Payment from "../models/paymentModel.js";
import Diagnosis from "../models/diagnosisModel.js";
import Patient from "../models/patientModel.js";
import Client from "../models/clientModel.js";
import Prescription from "../models/prescriptionModel.js";
import LabOrder from "../models/labOrderModel.js";
import Charge from "../models/chargeModel.js";
import PaymentAllocation from "../models/paymentAllocationModel.js";
import Document from "../models/documentModel.js";
import Person from "../models/personModel.js";
import Location from "../models/locationModel.js";
import CodeCatalog from "../models/codeCatalogModel.js";
import User from "../models/userModel.js";

// ─── SHARED HELPERS ───────────────────────────────────────────────────────────

const defaultFrom = () => new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
const parseDate = (str, fallback) => (str ? new Date(str) : fallback);
const optionalObjectId = (str) =>
  str ? new mongoose.Types.ObjectId(str) : null;

// Batch-resolve patient/client associations for audit log entries.
// Adds a `_subject` field to each entry: { patient_name?, client_name?, label? }
// `label` is set for system-level resources (User, Person, Location, CodeCatalog)
// that have no patient/client association.
const enrichAuditSubjects = async (entries) => {
  if (!entries.length) return entries;

  const toOid = (id) => new mongoose.Types.ObjectId(String(id));

  // Group resource_ids by resource type
  const byResource = new Map();
  for (const e of entries) {
    if (!byResource.has(e.resource)) byResource.set(e.resource, new Set());
    byResource.get(e.resource).add(String(e.resource_id));
  }

  const patientMap = new Map(); // patientId → name
  const clientMap = new Map(); // clientId  → "First Last"
  const labelMap = new Map(); // "Resource:id" → display label (system records)

  // ── Direct patient/client lookups ─────────────────────────────────────────
  if (byResource.has("Patient")) {
    const docs = await Patient.find(
      { _id: { $in: [...byResource.get("Patient")].map(toOid) } },
      "name",
    ).lean();
    for (const d of docs) patientMap.set(String(d._id), d.name);
  }
  if (byResource.has("Client")) {
    const docs = await Client.find(
      { _id: { $in: [...byResource.get("Client")].map(toOid) } },
      "first_name last_name",
    ).lean();
    for (const d of docs)
      clientMap.set(String(d._id), `${d.first_name} ${d.last_name}`);
  }

  // ── System-level resource lookups (no patient/client association) ─────────
  const SYSTEM_LOOKUPS = [
    { resource: "User", Model: User, proj: "email", fmt: (d) => d.email },
    {
      resource: "Person",
      Model: Person,
      proj: "first_name last_name",
      fmt: (d) => `${d.first_name} ${d.last_name}`,
    },
    { resource: "Location", Model: Location, proj: "name", fmt: (d) => d.name },
    {
      resource: "CodeCatalog",
      Model: CodeCatalog,
      proj: "code description",
      fmt: (d) => `${d.code} – ${d.description}`,
    },
  ];
  for (const { resource, Model, proj, fmt } of SYSTEM_LOOKUPS) {
    if (!byResource.has(resource)) continue;
    const docs = await Model.find(
      { _id: { $in: [...byResource.get(resource)].map(toOid) } },
      proj,
    ).lean();
    for (const d of docs) labelMap.set(`${resource}:${String(d._id)}`, fmt(d));
  }

  // ── Models with patient_id (and optionally client_id) ─────────────────────
  const PATIENT_ID_MODELS = {
    Appointment,
    Visit,
    Vaccination,
    Diagnosis,
    Prescription,
    LabOrder,
    Charge,
    Payment,
    Document,
    ServiceItem,
  };
  // PaymentAllocation has client_id but no patient_id
  const CLIENT_ONLY_MODELS = { PaymentAllocation };

  const resourceRefMap = new Map(); // resourceDocId → { patientId, clientId }

  for (const [resource, Model] of Object.entries(PATIENT_ID_MODELS)) {
    if (!byResource.has(resource)) continue;
    const docs = await Model.find(
      { _id: { $in: [...byResource.get(resource)].map(toOid) } },
      "patient_id client_id",
    ).lean();
    for (const d of docs)
      resourceRefMap.set(String(d._id), {
        patientId: d.patient_id ? String(d.patient_id) : null,
        clientId: d.client_id ? String(d.client_id) : null,
      });
  }
  for (const [resource, Model] of Object.entries(CLIENT_ONLY_MODELS)) {
    if (!byResource.has(resource)) continue;
    const docs = await Model.find(
      { _id: { $in: [...byResource.get(resource)].map(toOid) } },
      "client_id",
    ).lean();
    for (const d of docs)
      resourceRefMap.set(String(d._id), {
        patientId: null,
        clientId: d.client_id ? String(d.client_id) : null,
      });
  }

  // Batch-fetch any unresolved patients/clients referenced above
  const missingPatients = [
    ...new Set(
      [...resourceRefMap.values()]
        .map((r) => r.patientId)
        .filter((id) => id && !patientMap.has(id)),
    ),
  ];
  if (missingPatients.length) {
    const docs = await Patient.find(
      { _id: { $in: missingPatients.map(toOid) } },
      "name",
    ).lean();
    for (const d of docs) patientMap.set(String(d._id), d.name);
  }

  const missingClients = [
    ...new Set(
      [...resourceRefMap.values()]
        .map((r) => r.clientId)
        .filter((id) => id && !clientMap.has(id)),
    ),
  ];
  if (missingClients.length) {
    const docs = await Client.find(
      { _id: { $in: missingClients.map(toOid) } },
      "first_name last_name",
    ).lean();
    for (const d of docs)
      clientMap.set(String(d._id), `${d.first_name} ${d.last_name}`);
  }

  // ── Batch-resolve changed_by person names ────────────────────────────────
  const changedByUserIds = [
    ...new Set(
      entries
        .map((e) => (e.changed_by?._id ? String(e.changed_by._id) : null))
        .filter(Boolean),
    ),
  ];
  const personNameMap = new Map(); // userId → "First Last"
  if (changedByUserIds.length) {
    const persons = await Person.find(
      { user_id: { $in: changedByUserIds.map(toOid) } },
      "user_id first_name last_name",
    ).lean();
    for (const p of persons)
      personNameMap.set(String(p.user_id), `${p.first_name} ${p.last_name}`);
  }

  // ── Annotate entries ──────────────────────────────────────────────────────
  return entries.map((entry) => {
    const rid = String(entry.resource_id);
    let patient_name = null;
    let client_name = null;
    let label = null;

    if (entry.resource === "Patient") {
      patient_name = patientMap.get(rid) ?? null;
    } else if (entry.resource === "Client") {
      client_name = clientMap.get(rid) ?? null;
    } else if (labelMap.has(`${entry.resource}:${rid}`)) {
      label = labelMap.get(`${entry.resource}:${rid}`);
    } else {
      const refs = resourceRefMap.get(rid);
      if (refs?.patientId)
        patient_name = patientMap.get(refs.patientId) ?? null;
      if (refs?.clientId) client_name = clientMap.get(refs.clientId) ?? null;
    }

    const changedByUserId = entry.changed_by?._id
      ? String(entry.changed_by._id)
      : null;
    const changed_by_name = changedByUserId
      ? (personNameMap.get(changedByUserId) ??
        entry.changed_by?.email ??
        "System")
      : "System";

    return {
      ...entry,
      _subject: { patient_name, client_name, label },
      _changed_by_name: changed_by_name,
    };
  });
};

// ─── GET AUDIT LOG ────────────────────────────────────────────────────────────
// @desc    Query the audit log across all resources (paginated)
// @route   GET /api/v1/reports/audit-log
// @access  Admin
//
// Query params:
//   resource    — filter by resource model name (e.g. "Patient", "Visit")
//   resource_id — filter by a specific document's ObjectId
//   changed_by  — filter by the user who made the change (ObjectId)
//   action      — filter by "create" | "update" | "delete"
//   from        — ISO date string; lower bound on changed_at (inclusive)
//   to          — ISO date string; upper bound on changed_at (inclusive)
//   page        — page number (default: 1)
//   limit       — results per page (default: 25, max: 100)
const getAuditLog = asyncHandler(async (req, res) => {
  const { resource, resource_id, changed_by, action, from, to } = req.query;

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const skip = (page - 1) * limit;

  const filter = {};
  if (resource) filter.resource = resource;
  if (resource_id) {
    if (!mongoose.Types.ObjectId.isValid(resource_id)) {
      return res.json({ results: [], total: 0, page, pages: 0 });
    }
    filter.resource_id = new mongoose.Types.ObjectId(resource_id);
  }
  if (changed_by) filter.changed_by = changed_by;
  if (action) filter.action = action;

  if (from || to) {
    filter.changed_at = {};
    if (from) filter.changed_at.$gte = new Date(from);
    if (to) filter.changed_at.$lte = new Date(to);
  }

  const [rawResults, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ changed_at: -1 })
      .skip(skip)
      .limit(limit)
      .populate("changed_by", "email app_role")
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  const results = await enrichAuditSubjects(rawResults);

  res.json({
    results,
    total,
    page,
    pages: Math.ceil(total / limit),
  });
});

// ─── APPOINTMENTS REPORT ──────────────────────────────────────────────────────
// @desc    Flat list of appointments within a date range
// @route   GET /api/v1/reports/appointments
// @access  Admin, Veterinarian
//
// Query params: from, to, location_id, status, appointment_type
const getAppointmentsReport = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, defaultFrom());
  const to = parseDate(req.query.to, new Date());

  const match = { scheduled_at: { $gte: from, $lte: to } };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) match.location_id = locId;
  if (req.query.status) match.status = req.query.status;
  if (req.query.appointment_type)
    match.appointment_type = req.query.appointment_type;

  const results = await Appointment.find(match)
    .sort({ scheduled_at: 1 })
    .populate("patient_id", "name species breed")
    .populate("provider_id", "email")
    .populate("location_id", "name")
    .lean();

  res.json({ period: { from, to }, results });
});

// ─── VACCINATIONS DUE REPORT ──────────────────────────────────────────────────
// @desc    Patients with vaccinations due or overdue
// @route   GET /api/v1/reports/vaccinations-due
// @access  Admin, Super User, Veterinarian, Vet Tech
//
// Query params:
//   mode        — "overdue" (past-due only) | "upcoming" (due within days_ahead)
//                 omit for legacy behaviour (all up to cutoff)
//   days_ahead  — look-ahead window in days (default: 30); used for "upcoming"
//   location_id — filter by practice location
const getVaccinationsDue = asyncHandler(async (req, res) => {
  const mode = req.query.mode; // "overdue" | "upcoming" | undefined
  const daysAhead = Math.max(1, parseInt(req.query.days_ahead, 10) || 30);
  const now = new Date();
  const cutoff = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  let dateFilter;
  if (mode === "overdue") {
    dateFilter = { $lt: now };
  } else if (mode === "upcoming") {
    dateFilter = { $gte: now, $lte: cutoff };
  } else {
    dateFilter = { $lte: cutoff };
  }

  const filter = { due_date: dateFilter };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) filter.location_id = locId;

  const vaccinations = await Vaccination.find(filter)
    .sort({ due_date: 1 })
    .populate({
      path: "patient_id",
      select: "name species breed primary_client_id",
      populate: {
        path: "primary_client_id",
        select: "first_name last_name email phone",
      },
    })
    .populate("administered_by", "email");

  res.json(vaccinations);
});

// ─── PRESCRIPTIONS DUE REPORT ─────────────────────────────────────────────────
// @desc    Active prescriptions that are expired or expiring soon.
// @route   GET /api/v1/reports/prescriptions-due
// @access  Admin, Veterinarian, Vet Tech
//
// Query params:
//   mode        — "expired" (end_date in past) | "expiring-soon" (end_date within days_ahead)
//   days_ahead  — look-ahead window in days (default: 30); used for "expiring-soon"
//   location_id — filter by practice location
const getPrescriptionsDue = asyncHandler(async (req, res) => {
  const mode = req.query.mode; // "expired" | "expiring-soon"
  const daysAhead = Math.max(1, parseInt(req.query.days_ahead, 10) || 30);
  const now = new Date();
  const cutoff = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  let dateFilter;
  if (mode === "expired") {
    dateFilter = { $lt: now };
  } else if (mode === "expiring-soon") {
    dateFilter = { $gte: now, $lte: cutoff };
  } else {
    dateFilter = { $lte: cutoff };
  }

  const filter = { end_date: dateFilter, status: "active" };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) filter.location_id = locId;

  const prescriptions = await Prescription.find(filter)
    .sort({ end_date: 1 })
    .populate({
      path: "patient_id",
      select: "name species breed primary_client_id",
      populate: {
        path: "primary_client_id",
        select: "first_name last_name email phone",
      },
    });

  res.json(prescriptions);
});

// ─── PATIENT ACTIVITY REPORT ──────────────────────────────────────────────────
// @desc    Patient visit frequency and last visit date over a date range
// @route   GET /api/v1/reports/patient-activity
// @access  Admin, Super User, Veterinarian
//
// Query params: from, to, location_id
const getPatientActivity = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, defaultFrom());
  const to = parseDate(req.query.to, new Date());

  const match = {
    visit_date: { $gte: from, $lte: to },
    status: "signed-off",
  };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) match.location_id = locId;

  const activity = await Visit.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$patient_id",
        visit_count: { $sum: 1 },
        last_visit: { $max: "$visit_date" },
      },
    },
    { $sort: { last_visit: -1 } },
    {
      $lookup: {
        from: "patients",
        localField: "_id",
        foreignField: "_id",
        as: "patient",
      },
    },
    { $unwind: "$patient" },
    {
      $project: {
        _id: 0,
        patient_id: "$_id",
        patient_name: "$patient.name",
        patient_species: "$patient.species",
        visit_count: 1,
        last_visit: 1,
      },
    },
  ]);

  res.json({ period: { from, to }, results: activity });
});

// ─── SERVICES RENDERED REPORT ─────────────────────────────────────────────────
// @desc    Service items rendered by name and quantity over a date range
//          (informational only — no monetary totals)
// @route   GET /api/v1/reports/services-rendered
// @access  Admin, Super User
//
// Query params: from, to, location_id
const getServicesRendered = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, defaultFrom());
  const to = parseDate(req.query.to, new Date());

  const match = {
    createdAt: { $gte: from, $lte: to },
    status: "recorded",
  };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) match.location_id = locId;

  const services = await ServiceItem.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$service_name",
        count: { $sum: 1 },
        total_quantity: { $sum: "$quantity" },
      },
    },
    { $sort: { total_quantity: -1, _id: 1 } },
    {
      $project: {
        _id: 0,
        service_name: "$_id",
        count: 1,
        total_quantity: 1,
      },
    },
  ]);

  res.json({ period: { from, to }, results: services });
});

// ─── VACCINATIONS RENDERED REPORT ─────────────────────────────────────────────
// @desc    Vaccinations recorded, grouped by vaccine name.
// @route   GET /api/v1/reports/vaccinations-rendered
// @access  Admin
//
// Query params: from, to, location_id
const getVaccinationsRendered = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, defaultFrom());
  const to = parseDate(req.query.to, new Date());

  const match = { createdAt: { $gte: from, $lte: to }, status: "recorded" };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) match.location_id = locId;

  const results = await Vaccination.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$vaccine_name",
        count: { $sum: 1 },
        total_quantity: { $sum: { $ifNull: ["$billing_quantity", 1] } },
      },
    },
    { $sort: { total_quantity: -1, _id: 1 } },
    { $project: { _id: 0, name: "$_id", count: 1, total_quantity: 1 } },
  ]);

  res.json({ period: { from, to }, results });
});

// ─── PRESCRIPTIONS RENDERED REPORT ────────────────────────────────────────────
// @desc    Prescriptions recorded, grouped by medication name.
// @route   GET /api/v1/reports/prescriptions-rendered
// @access  Admin
//
// Query params: from, to, location_id
const getPrescriptionsRendered = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, defaultFrom());
  const to = parseDate(req.query.to, new Date());

  const match = {
    createdAt: { $gte: from, $lte: to },
    status: { $ne: "in error" },
  };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) match.location_id = locId;

  const results = await Prescription.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$medication_name",
        count: { $sum: 1 },
        total_quantity: { $sum: { $ifNull: ["$billing_quantity", 1] } },
      },
    },
    { $sort: { total_quantity: -1, _id: 1 } },
    { $project: { _id: 0, name: "$_id", count: 1, total_quantity: 1 } },
  ]);

  res.json({ period: { from, to }, results });
});

// ─── LAB ORDERS RENDERED REPORT ───────────────────────────────────────────────
// @desc    Lab orders recorded, grouped by test name.
// @route   GET /api/v1/reports/lab-orders-rendered
// @access  Admin
//
// Query params: from, to, location_id
const getLabOrdersRendered = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, defaultFrom());
  const to = parseDate(req.query.to, new Date());

  const match = {
    createdAt: { $gte: from, $lte: to },
    status: { $ne: "in error" },
  };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) match.location_id = locId;

  const results = await LabOrder.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$test_name",
        count: { $sum: 1 },
        total_quantity: { $sum: { $ifNull: ["$billing_quantity", 1] } },
      },
    },
    { $sort: { total_quantity: -1, _id: 1 } },
    { $project: { _id: 0, name: "$_id", count: 1, total_quantity: 1 } },
  ]);

  res.json({ period: { from, to }, results });
});

// ─── REVENUE SUMMARY REPORT ───────────────────────────────────────────────────
// @desc    Total charges, payments received, and outstanding balance over a date range
// @route   GET /api/v1/reports/revenue-summary
// @access  Admin, Super User
//
// Query params: from, to, location_id
const getRevenueSummary = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, defaultFrom());
  const to = parseDate(req.query.to, new Date());

  const dateRange = { $gte: from, $lte: to };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  const locFilter = locId ? { location_id: locId } : {};

  const [chargesResult, paymentsResult] = await Promise.all([
    ServiceItem.aggregate([
      { $match: { createdAt: dateRange, status: "recorded", ...locFilter } },
      {
        $group: {
          _id: null,
          subtotal: { $sum: { $multiply: ["$quantity", "$unit_price"] } },
          tax_total: { $sum: "$tax_amount" },
          total_charges: { $sum: "$total_amount" },
          charge_count: { $sum: 1 },
        },
      },
    ]),
    Payment.aggregate([
      {
        $match: {
          payment_date: dateRange,
          status: "recorded",
          ...locFilter,
        },
      },
      {
        $group: {
          _id: null,
          total_payments: { $sum: "$amount" },
          payment_count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const charges = chargesResult[0] ?? {
    subtotal: 0,
    tax_total: 0,
    total_charges: 0,
    charge_count: 0,
  };
  const payments = paymentsResult[0] ?? {
    total_payments: 0,
    payment_count: 0,
  };

  res.json({
    period: { from, to },
    subtotal: charges.subtotal,
    tax_total: charges.tax_total,
    total_charges: charges.total_charges,
    charge_count: charges.charge_count,
    total_payments: payments.total_payments,
    payment_count: payments.payment_count,
    balance_due: charges.total_charges - payments.total_payments,
  });
});

// ─── TOP DIAGNOSES REPORT ─────────────────────────────────────────────────────
// @desc    Most frequently recorded diagnoses over a date range
// @route   GET /api/v1/reports/top-diagnoses
// @access  Admin, Super User, Veterinarian
//
// Query params: from, to, limit (default: 10, max: 50)
const getTopDiagnoses = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, defaultFrom());
  const to = parseDate(req.query.to, new Date());
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));

  const diagnoses = await Diagnosis.aggregate([
    { $match: { diagnosed_at: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: "$description",
        count: { $sum: 1 },
        code: { $first: "$code" },
      },
    },
    { $sort: { count: -1, _id: 1 } },
    { $limit: limit },
    {
      $project: {
        _id: 0,
        description: "$_id",
        count: 1,
        code: 1,
      },
    },
  ]);

  res.json({ period: { from, to }, results: diagnoses });
});

// ─── PAYMENTS REPORT ──────────────────────────────────────────────────────────
// @desc    Recorded payments with allocated and remaining amounts.
// @route   GET /api/v1/reports/payments
// @access  Admin
//
// Query params: from, to, method (cash | check | credit card | debit card | other)
const getPaymentsReport = asyncHandler(async (req, res) => {
  const { from, to, method } = req.query;

  const baseMatch = { status: "recorded" };
  if (from || to) {
    baseMatch.payment_date = {};
    if (from) baseMatch.payment_date.$gte = new Date(from);
    if (to) baseMatch.payment_date.$lte = new Date(to);
  }
  if (method) baseMatch.payment_method = method;

  const pipeline = [
    { $match: baseMatch },
    {
      $lookup: {
        from: "paymentallocations",
        localField: "_id",
        foreignField: "payment_id",
        as: "_allocs",
      },
    },
    {
      $addFields: {
        allocated: { $sum: "$_allocs.amount" },
        remaining: { $subtract: ["$amount", { $sum: "$_allocs.amount" }] },
      },
    },
    {
      $lookup: {
        from: "clients",
        localField: "client_id",
        foreignField: "_id",
        pipeline: [{ $project: { first_name: 1, last_name: 1 } }],
        as: "_client",
      },
    },
    {
      $project: {
        payment_date: 1,
        payment_method: 1,
        check_number: 1,
        card_last_four: 1,
        amount: 1,
        allocated: 1,
        remaining: 1,
        client_name: {
          $concat: [
            { $ifNull: [{ $arrayElemAt: ["$_client.first_name", 0] }, ""] },
            " ",
            { $ifNull: [{ $arrayElemAt: ["$_client.last_name", 0] }, ""] },
          ],
        },
      },
    },
    { $sort: { payment_date: -1 } },
  ];

  const results = await Payment.aggregate(pipeline);
  res.json({ results });
});

// ─── OUTSTANDING CHARGES REPORT ───────────────────────────────────────────────
// @desc    Posted charges with a remaining balance > 0, enriched with patient name.
// @route   GET /api/v1/reports/outstanding-charges
// @access  Admin
//
// Query params: from, to, type (service_item | vaccination | prescription | lab_order)
const getOutstandingChargesReport = asyncHandler(async (req, res) => {
  const { from, to, type } = req.query;

  const baseMatch = { status: "posted" };
  if (from || to) {
    baseMatch.posted_at = {};
    if (from) baseMatch.posted_at.$gte = new Date(from);
    if (to) baseMatch.posted_at.$lte = new Date(to);
  }
  if (type) baseMatch.source_type = type;

  const pipeline = [
    { $match: baseMatch },
    {
      $lookup: {
        from: "paymentallocations",
        localField: "_id",
        foreignField: "charge_id",
        as: "_allocs",
      },
    },
    {
      $addFields: {
        remaining_balance: {
          $subtract: ["$total_amount", { $sum: "$_allocs.amount" }],
        },
      },
    },
    { $match: { remaining_balance: { $gt: 0 } } },
    {
      $lookup: {
        from: "patients",
        localField: "patient_id",
        foreignField: "_id",
        pipeline: [{ $project: { name: 1, species: 1 } }],
        as: "_patient",
      },
    },
    {
      $project: {
        description: 1,
        source_type: 1,
        total_amount: 1,
        remaining_balance: 1,
        posted_at: 1,
        patient_name: { $arrayElemAt: ["$_patient.name", 0] },
        patient_species: { $arrayElemAt: ["$_patient.species", 0] },
      },
    },
    { $sort: { posted_at: 1 } },
  ];

  const results = await Charge.aggregate(pipeline);
  res.json({ results });
});

// ─── UNPOSTED CHARGES REPORT ───────────────────────────────────────────────────
// @desc    All source billing items (service items, vaccinations, prescriptions,
//          lab orders) with is_posted: false, enriched with patient / client /
//          location names.
// @route   GET /api/v1/reports/unposted-charges
// @access  Admin
//
// Query params: from, to, type (service_item | vaccination | prescription | lab_order)
const getUnpostedChargesReport = asyncHandler(async (req, res) => {
  const { from, to, type } = req.query;

  const baseMatch = { is_posted: false };
  if (from || to) {
    baseMatch.createdAt = {};
    if (from) baseMatch.createdAt.$gte = new Date(from);
    if (to) baseMatch.createdAt.$lte = new Date(to);
  }

  const subPipeline = (type, descField) => [
    { $match: baseMatch },
    { $addFields: { _type: type, description: `$${descField}` } },
  ];

  const pipeline = [
    { $match: baseMatch },
    { $addFields: { _type: "service_item", description: "$service_name" } },
    {
      $unionWith: {
        coll: "vaccinations",
        pipeline: subPipeline("vaccination", "vaccine_name"),
      },
    },
    {
      $unionWith: {
        coll: "prescriptions",
        pipeline: subPipeline("prescription", "medication_name"),
      },
    },
    {
      $unionWith: {
        coll: "laborders",
        pipeline: subPipeline("lab_order", "test_name"),
      },
    },
    {
      $lookup: {
        from: "patients",
        localField: "patient_id",
        foreignField: "_id",
        as: "_patient",
      },
    },
    { $unwind: { path: "$_patient", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "clients",
        localField: "_patient.primary_client_id",
        foreignField: "_id",
        as: "_client",
      },
    },
    { $unwind: { path: "$_client", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "locations",
        localField: "location_id",
        foreignField: "_id",
        as: "_location",
      },
    },
    { $unwind: { path: "$_location", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _type: 1,
        description: 1,
        patient_name: "$_patient.name",
        patient_species: "$_patient.species",
        client_name: {
          $concat: ["$_client.first_name", " ", "$_client.last_name"],
        },
        client_email: "$_client.email",
        client_phone: "$_client.phone",
        location_name: "$_location.name",
        unit_price: 1,
        total_amount: 1,
        createdAt: 1,
      },
    },
    { $sort: { createdAt: -1 } },
  ];

  // Filter by source type after the union if requested
  if (type) {
    pipeline.push({ $match: { _type: type } });
  }

  const results = await ServiceItem.aggregate(pipeline);
  res.json({ results });
});

export {
  getAuditLog,
  getAppointmentsReport,
  getVaccinationsDue,
  getPrescriptionsDue,
  getPatientActivity,
  getServicesRendered,
  getVaccinationsRendered,
  getPrescriptionsRendered,
  getLabOrdersRendered,
  getRevenueSummary,
  getTopDiagnoses,
  getUnpostedChargesReport,
  getOutstandingChargesReport,
  getPaymentsReport,
};

import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import AuditLog from "../models/auditLogModel.js";
import Appointment from "../models/appointmentModel.js";
import Vaccination from "../models/vaccinationModel.js";
import Visit from "../models/visitModel.js";
import ServiceItem from "../models/serviceItemModel.js";
import Payment from "../models/paymentModel.js";
import Diagnosis from "../models/diagnosisModel.js";

// ─── SHARED HELPERS ───────────────────────────────────────────────────────────

const defaultFrom = () => new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
const parseDate = (str, fallback) => (str ? new Date(str) : fallback);
const optionalObjectId = (str) =>
  str ? new mongoose.Types.ObjectId(str) : null;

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
  if (resource_id) filter.resource_id = resource_id;
  if (changed_by) filter.changed_by = changed_by;
  if (action) filter.action = action;

  if (from || to) {
    filter.changed_at = {};
    if (from) filter.changed_at.$gte = new Date(from);
    if (to) filter.changed_at.$lte = new Date(to);
  }

  const [results, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ changed_at: -1 })
      .skip(skip)
      .limit(limit)
      .populate("changed_by", "email app_role"),
    AuditLog.countDocuments(filter),
  ]);

  res.json({
    results,
    total,
    page,
    pages: Math.ceil(total / limit),
  });
});

// ─── APPOINTMENTS REPORT ──────────────────────────────────────────────────────
// @desc    Appointment counts by status, type, provider, and location over a date range
// @route   GET /api/v1/reports/appointments
// @access  Admin, Super User, Veterinarian
//
// Query params: from, to, location_id
const getAppointmentsReport = asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, defaultFrom());
  const to = parseDate(req.query.to, new Date());

  const match = { scheduled_at: { $gte: from, $lte: to } };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) match.location_id = locId;

  const [byStatus, byType, byProvider, byLocation] = await Promise.all([
    Appointment.aggregate([
      { $match: match },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, status: "$_id", count: 1 } },
    ]),
    Appointment.aggregate([
      { $match: match },
      { $group: { _id: "$appointment_type", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, appointment_type: "$_id", count: 1 } },
    ]),
    Appointment.aggregate([
      { $match: match },
      { $group: { _id: "$provider_id", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $project: { _id: 0, provider_id: "$_id", count: 1 } },
    ]),
    Appointment.aggregate([
      { $match: match },
      { $group: { _id: "$location_id", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $project: { _id: 0, location_id: "$_id", count: 1 } },
    ]),
  ]);

  res.json({
    period: { from, to },
    by_status: byStatus,
    by_type: byType,
    by_provider: byProvider,
    by_location: byLocation,
  });
});

// ─── VACCINATIONS DUE REPORT ──────────────────────────────────────────────────
// @desc    Patients with vaccinations due or overdue within the next N days
// @route   GET /api/v1/reports/vaccinations-due
// @access  Admin, Super User, Veterinarian, Vet Tech
//
// Query params:
//   days_ahead  — look-ahead window in days (default: 90); includes past-due
//   location_id — filter by practice location
const getVaccinationsDue = asyncHandler(async (req, res) => {
  const daysAhead = Math.max(1, parseInt(req.query.days_ahead, 10) || 90);
  const cutoff = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  const filter = { due_date: { $lte: cutoff } };
  const locId = req.query.location_id
    ? optionalObjectId(req.query.location_id)
    : null;
  if (locId) filter.location_id = locId;

  const vaccinations = await Vaccination.find(filter)
    .sort({ due_date: 1 })
    .populate("patient_id", "name species breed client_id")
    .populate("administered_by", "email");

  res.json(vaccinations);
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

export {
  getAuditLog,
  getAppointmentsReport,
  getVaccinationsDue,
  getPatientActivity,
  getServicesRendered,
  getRevenueSummary,
  getTopDiagnoses,
};

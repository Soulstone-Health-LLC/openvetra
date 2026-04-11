import asyncHandler from "express-async-handler";
import PDFDocument from "pdfkit";
import Charge from "../models/chargeModel.js";
import Payment from "../models/paymentModel.js";
import Client from "../models/clientModel.js";
import Patient from "../models/patientModel.js";
import ServiceItem from "../models/serviceItemModel.js";
import Vaccination from "../models/vaccinationModel.js";
import LabResult from "../models/labResultModel.js";
import Prescription from "../models/prescriptionModel.js";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const buildStatement = async (chargeFilter, paymentFilter) => {
  const [charges, payments] = await Promise.all([
    Charge.find({ ...chargeFilter, status: "posted" }).sort({
      posted_at: 1,
    }),
    Payment.find({ ...paymentFilter, status: "recorded" }).sort({
      payment_date: 1,
    }),
  ]);

  const subtotal = charges.reduce(
    (s, c) => s + (c.quantity ?? 1) * (c.unit_price ?? 0),
    0,
  );
  const tax_total = charges.reduce((s, c) => s + (c.tax_amount ?? 0), 0);
  const total_charges = charges.reduce((s, c) => s + (c.total_amount ?? 0), 0);
  const total_payments = payments.reduce((s, p) => s + (p.amount ?? 0), 0);
  const balance_due = total_charges - total_payments;

  return {
    charges,
    payments,
    summary: {
      subtotal,
      tax_total,
      total_charges,
      total_payments,
      balance_due,
    },
  };
};

const buildPDF = (doc, title, entityLabel, charges, payments, summary) => {
  doc.fontSize(20).text(title, { align: "center" }).moveDown();
  doc.fontSize(12).text(entityLabel).moveDown();

  doc.fontSize(14).text("Charges").moveDown(0.5);
  if (charges.length === 0) {
    doc.fontSize(10).text("No recorded charges.");
  } else {
    charges.forEach((c) => {
      doc
        .fontSize(10)
        .text(
          `${c.description}  |  qty: ${c.quantity}  @  $${(c.unit_price ?? 0).toFixed(2)}  =  $${(c.total_amount ?? 0).toFixed(2)}`,
        );
    });
  }
  doc.moveDown();

  doc.fontSize(14).text("Payments").moveDown(0.5);
  if (payments.length === 0) {
    doc.fontSize(10).text("No recorded payments.");
  } else {
    payments.forEach((p) => {
      const date = p.payment_date
        ? new Date(p.payment_date).toLocaleDateString()
        : "—";
      doc
        .fontSize(10)
        .text(
          `${date}  |  ${p.payment_method}  |  $${(p.amount ?? 0).toFixed(2)}`,
        );
    });
  }
  doc.moveDown();

  doc
    .fontSize(12)
    .text(`Subtotal:        $${summary.subtotal.toFixed(2)}`)
    .text(`Tax:             $${summary.tax_total.toFixed(2)}`)
    .text(`Total Charges:   $${summary.total_charges.toFixed(2)}`)
    .text(`Total Payments:  $${summary.total_payments.toFixed(2)}`)
    .moveDown(0.5)
    .fontSize(14)
    .text(`Balance Due:     $${summary.balance_due.toFixed(2)}`);
};

// ─── CLIENT STATEMENT (JSON) ──────────────────────────────────────────────────
// @desc    Generate current statement for a client (all charges/payments)
// @route   GET /api/v1/invoices/client/:clientId
// @access  Admin, Super User, Veterinarian, Receptionist
const getClientStatement = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.clientId);
  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }

  const { charges, payments, summary } = await buildStatement(
    { client_id: req.params.clientId },
    { client_id: req.params.clientId },
  );

  res.json({ client, charges, payments, summary });
});

// ─── CLIENT STATEMENT (PDF) ───────────────────────────────────────────────────
// @desc    Generate and stream a PDF statement for a client
// @route   GET /api/v1/invoices/client/:clientId/pdf
// @access  Admin, Super User, Veterinarian, Receptionist
const getClientStatementPDF = asyncHandler(async (req, res) => {
  const client = await Client.findById(req.params.clientId);
  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }

  const { charges, payments, summary } = await buildStatement(
    { client_id: req.params.clientId },
    { client_id: req.params.clientId },
  );

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="statement-client-${req.params.clientId}.pdf"`,
  );

  const doc = new PDFDocument({ margin: 50 });
  doc.pipe(res);
  buildPDF(
    doc,
    "Client Statement",
    `Client: ${client.first_name} ${client.last_name}`,
    charges,
    payments,
    summary,
  );
  doc.end();
});

// ─── PATIENT STATEMENT (JSON) ─────────────────────────────────────────────────
// @desc    Generate statement scoped to a single patient
// @route   GET /api/v1/invoices/patient/:patientId
// @access  Admin, Super User, Veterinarian, Receptionist
const getPatientStatement = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.patientId);
  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  const { charges, payments, summary } = await buildStatement(
    { patient_id: req.params.patientId },
    { patient_id: req.params.patientId },
  );

  res.json({ patient, charges, payments, summary });
});

// ─── PATIENT STATEMENT (PDF) ──────────────────────────────────────────────────
// @desc    Generate and stream a PDF statement scoped to a patient
// @route   GET /api/v1/invoices/patient/:patientId/pdf
// @access  Admin, Super User, Veterinarian, Receptionist
const getPatientStatementPDF = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.patientId);
  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  const { charges, payments, summary } = await buildStatement(
    { patient_id: req.params.patientId },
    { patient_id: req.params.patientId },
  );

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="statement-patient-${req.params.patientId}.pdf"`,
  );

  const doc = new PDFDocument({ margin: 50 });
  doc.pipe(res);
  buildPDF(
    doc,
    "Patient Statement",
    `Patient: ${patient.name}`,
    charges,
    payments,
    summary,
  );
  doc.end();
});

// ─── LEDGER SUMMARY ──────────────────────────────────────────────────────────
// @desc    Aggregated counts/sums for the ledger landing page cards
// @route   GET /api/v1/invoices/ledger-summary
// @access  Admin, Veterinarian, Vet Tech, Office Staff
const getLedgerSummary = asyncHandler(async (_req, res) => {
  const unpostedAgg = (model) =>
    model.aggregate([
      { $match: { is_posted: { $ne: true } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          sum: { $sum: { $ifNull: ["$total_amount", 0] } },
        },
      },
    ]);

  const [
    svcAgg,
    vaccAgg,
    labAgg,
    rxAgg,
    outstandingChargesAgg,
    unallocatedPaymentsAgg,
  ] = await Promise.all([
    unpostedAgg(ServiceItem),
    unpostedAgg(Vaccination),
    unpostedAgg(LabResult),
    unpostedAgg(Prescription),
    // Outstanding charges: group posted charges by client to count distinct clients,
    // then roll up into a single summary row
    Charge.aggregate([
      { $match: { status: "posted" } },
      {
        $lookup: {
          from: "paymentallocations",
          localField: "_id",
          foreignField: "charge_id",
          as: "allocs",
        },
      },
      {
        $addFields: {
          remaining: {
            $subtract: ["$total_amount", { $sum: "$allocs.amount" }],
          },
        },
      },
      { $match: { remaining: { $gt: 0 } } },
      {
        $group: {
          _id: "$client_id",
          charges_count: { $sum: 1 },
          charges_sum: { $sum: "$remaining" },
        },
      },
      {
        $group: {
          _id: null,
          clients_count: { $sum: 1 },
          charges_count: { $sum: "$charges_count" },
          charges_sum: { $sum: "$charges_sum" },
        },
      },
    ]),
    // Unallocated payments: payments where amount > sum of allocations
    Payment.aggregate([
      { $match: { status: "recorded" } },
      {
        $lookup: {
          from: "paymentallocations",
          localField: "_id",
          foreignField: "payment_id",
          as: "allocs",
        },
      },
      {
        $addFields: {
          remaining: { $subtract: ["$amount", { $sum: "$allocs.amount" }] },
        },
      },
      { $match: { remaining: { $gt: 0 } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          sum: { $sum: "$remaining" },
        },
      },
    ]),
  ]);

  res.json({
    unposted_count:
      (svcAgg[0]?.count ?? 0) +
      (vaccAgg[0]?.count ?? 0) +
      (labAgg[0]?.count ?? 0) +
      (rxAgg[0]?.count ?? 0),
    unposted_sum:
      (svcAgg[0]?.sum ?? 0) +
      (vaccAgg[0]?.sum ?? 0) +
      (labAgg[0]?.sum ?? 0) +
      (rxAgg[0]?.sum ?? 0),
    outstanding_charges_count: outstandingChargesAgg[0]?.charges_count ?? 0,
    outstanding_charges_sum: outstandingChargesAgg[0]?.charges_sum ?? 0,
    unallocated_payments_count: unallocatedPaymentsAgg[0]?.count ?? 0,
    unallocated_payments_sum: unallocatedPaymentsAgg[0]?.sum ?? 0,
    outstanding_balance: outstandingChargesAgg[0]?.charges_sum ?? 0,
    clients_with_balances_count: outstandingChargesAgg[0]?.clients_count ?? 0,
  });
});

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
// @desc    Billing dashboard stats
// @route   GET /api/v1/invoices/dashboard
// @access  Admin, Veterinarian, Vet Tech, Office Staff
const getDashboard = asyncHandler(async (_req, res) => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [chargeAgg, unpostedCount, paymentsThisMonth] = await Promise.all([
    // Sum of all posted charges across all clients
    Charge.aggregate([
      { $match: { status: "posted" } },
      { $group: { _id: null, total: { $sum: "$total_amount" } } },
    ]),
    // Count of source records that are not yet posted — approximated via charges
    // (we count clients with at least one posted charge then derive balance)
    // For simplicity, outstanding_balance = sum(posted charges) - sum(recorded payments)
    Payment.aggregate([
      { $match: { status: "recorded" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    // Payments recorded this calendar month
    Payment.countDocuments({
      status: "recorded",
      payment_date: { $gte: startOfMonth },
    }),
  ]);

  const totalCharges = chargeAgg[0]?.total ?? 0;
  const totalPayments = unpostedCount[0]?.total ?? 0;
  const outstandingBalance = totalCharges - totalPayments;

  // Count of distinct clients with outstanding balance
  const clientsWithBalance = await Charge.aggregate([
    { $match: { status: "posted" } },
    { $group: { _id: "$client_id", chargeTotal: { $sum: "$total_amount" } } },
  ]);

  const clientIds = clientsWithBalance.map((c) => c._id);
  const paymentsByClient = await Payment.aggregate([
    { $match: { client_id: { $in: clientIds }, status: "recorded" } },
    { $group: { _id: "$client_id", payTotal: { $sum: "$amount" } } },
  ]);
  const payMap = Object.fromEntries(
    paymentsByClient.map((p) => [p._id.toString(), p.payTotal]),
  );

  const clientsWithBalancesCount = clientsWithBalance.filter(
    (c) => c.chargeTotal - (payMap[c._id.toString()] ?? 0) > 0,
  ).length;

  res.json({
    outstanding_balance: outstandingBalance,
    payments_this_month: paymentsThisMonth,
    clients_with_balances_count: clientsWithBalancesCount,
  });
});

// ─── BALANCES ─────────────────────────────────────────────────────────────────
// @desc    Clients with outstanding balances
// @route   GET /api/v1/invoices/balances
// @access  Admin, Veterinarian, Vet Tech, Office Staff
const getBalances = asyncHandler(async (_req, res) => {
  // Use allocation-aware math: remaining = total_amount - sum(allocations per charge)
  const chargesByClient = await Charge.aggregate([
    { $match: { status: "posted" } },
    {
      $lookup: {
        from: "paymentallocations",
        localField: "_id",
        foreignField: "charge_id",
        as: "allocs",
      },
    },
    {
      $addFields: {
        allocated: { $sum: "$allocs.amount" },
        remaining: {
          $subtract: ["$total_amount", { $sum: "$allocs.amount" }],
        },
      },
    },
    {
      $group: {
        _id: "$client_id",
        total_charges: { $sum: "$total_amount" },
        total_allocated: { $sum: "$allocated" },
        balance_due: { $sum: "$remaining" },
      },
    },
    { $match: { balance_due: { $gt: 0 } } },
  ]);

  const clientIds = chargesByClient.map((c) => c._id);

  const clients = await Client.find({ _id: { $in: clientIds } }).select(
    "first_name last_name email",
  );
  const clientMap = Object.fromEntries(
    clients.map((c) => [c._id.toString(), c]),
  );

  const balances = chargesByClient
    .map((c) => ({
      client_id: c._id,
      client: clientMap[c._id.toString()] ?? null,
      total_charges: c.total_charges,
      total_payments: c.total_allocated,
      balance_due: c.balance_due,
    }))
    .sort((a, b) => b.balance_due - a.balance_due);

  res.json(balances);
});

export {
  getClientStatement,
  getClientStatementPDF,
  getPatientStatement,
  getPatientStatementPDF,
  getDashboard,
  getBalances,
  getLedgerSummary,
};

import asyncHandler from "express-async-handler";
import PDFDocument from "pdfkit";
import ServiceItem from "../models/serviceItemModel.js";
import Payment from "../models/paymentModel.js";
import Client from "../models/clientModel.js";
import Patient from "../models/patientModel.js";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const buildStatement = async (itemFilter, paymentFilter) => {
  const [charges, payments] = await Promise.all([
    ServiceItem.find({ ...itemFilter, status: "recorded" }).sort({
      createdAt: 1,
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
          `${c.service_name}  |  qty: ${c.quantity}  @  $${(c.unit_price ?? 0).toFixed(2)}  =  $${(c.total_amount ?? 0).toFixed(2)}`,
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

export {
  getClientStatement,
  getClientStatementPDF,
  getPatientStatement,
  getPatientStatementPDF,
};

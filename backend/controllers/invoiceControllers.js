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
import PracticeSettings from "../models/practiceSettingsModel.js";
import Location from "../models/locationModel.js";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const buildStatement = async (chargeFilter, paymentFilter, opts = {}) => {
  const { date_from, date_to, visit_id } = opts;

  const extraChargeFilter = {};
  if (date_from || date_to) {
    extraChargeFilter.posted_at = {};
    if (date_from) extraChargeFilter.posted_at.$gte = new Date(date_from);
    if (date_to) {
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      extraChargeFilter.posted_at.$lte = end;
    }
  }
  if (visit_id) extraChargeFilter.visit_id = visit_id;

  const extraPaymentFilter = {};
  if (date_from || date_to) {
    extraPaymentFilter.payment_date = {};
    if (date_from) extraPaymentFilter.payment_date.$gte = new Date(date_from);
    if (date_to) {
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      extraPaymentFilter.payment_date.$lte = end;
    }
  }

  // When a start date is provided, compute the opening (prior) balance —
  // the net of all posted charges and recorded payments BEFORE date_from.
  // This ensures the Balance Due always reflects the client's true balance
  // regardless of which date window is selected (similar to a bank statement).
  let opening_balance = 0;
  if (date_from) {
    const priorCutoff = new Date(date_from);
    const [priorCharges, priorPayments] = await Promise.all([
      Charge.find({
        ...chargeFilter,
        status: "posted",
        posted_at: { $lt: priorCutoff },
      }),
      Payment.find({
        ...paymentFilter,
        status: "recorded",
        payment_date: { $lt: priorCutoff },
      }),
    ]);
    const priorChargeTotal = priorCharges.reduce(
      (s, c) => s + (c.total_amount ?? 0),
      0,
    );
    const priorPaymentTotal = priorPayments.reduce(
      (s, p) => s + (p.amount ?? 0),
      0,
    );
    opening_balance = priorChargeTotal - priorPaymentTotal;
  }

  const [charges, payments] = await Promise.all([
    Charge.find({ ...chargeFilter, ...extraChargeFilter, status: "posted" })
      .populate("patient_id", "name")
      .populate("visit_id", "visit_date")
      .sort({ posted_at: 1 }),
    Payment.find({
      ...paymentFilter,
      ...extraPaymentFilter,
      status: "recorded",
    }).sort({ payment_date: 1 }),
  ]);

  const subtotal = charges.reduce(
    (s, c) => s + (c.quantity ?? 1) * (c.unit_price ?? 0),
    0,
  );
  const tax_total = charges.reduce((s, c) => s + (c.tax_amount ?? 0), 0);
  const total_charges = charges.reduce((s, c) => s + (c.total_amount ?? 0), 0);
  const total_payments = payments.reduce((s, p) => s + (p.amount ?? 0), 0);
  const balance_due = opening_balance + total_charges - total_payments;

  return {
    charges,
    payments,
    summary: {
      opening_balance,
      subtotal,
      tax_total,
      total_charges,
      total_payments,
      balance_due,
    },
  };
};

// ─── STATEMENT PDF HELPER ──────────────────────────────────────────────────────
// Professional #10 Double Window Envelope layout (US Letter, 612×792pt).
// Fold lines at y=264pt (top) and y=528pt (bottom) divide the page into thirds:
//   Top third    (0–264):   return address + mailing address windows + account bar
//   Middle third (264–528): charges table + summary totals
//   Bottom third (528–792): remittance stub
//
const buildStatementPDF = (
  doc,
  {
    practice,
    location,
    entity,
    entityType,
    charges,
    payments,
    summary,
    dateRange,
  },
) => {
  // ── page geometry constants ────────────────────────────────────────────────
  const ML = 36; // left margin
  const MR = 36; // right margin
  const CW = 612 - ML - MR; // content width = 540pt
  const RE = 612 - MR; // right edge = 576pt
  const FOLD1 = 264; // top fold, y ≈ 3.667"
  const FOLD2 = 528; // bottom fold, y ≈ 7.333"

  // ── color palette ──────────────────────────────────────────────────────────
  const NAVY = "#1a3a5c";
  const WHITE = "#ffffff";
  const BLACK = "#1a202c";
  const DGRAY = "#4a5568";
  const LGRAY = "#718096";
  const LINE = "#cbd5e0";
  const BG = "#f7fafc";
  const GREEN = "#276749";
  const RED = "#c53030";

  // ── formatters ─────────────────────────────────────────────────────────────
  const fmtAmt = (n) =>
    (n ?? 0).toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    });

  const fmtShortDate = (d) =>
    d
      ? new Date(d).toLocaleDateString("en-US", {
          month: "numeric",
          day: "numeric",
          year: "2-digit",
        })
      : "—";

  const fmtLongDate = (d) =>
    d
      ? new Date(d).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : "—";

  const SOURCE_LABEL = {
    service_item: "Service",
    vaccination: "Vaccine",
    prescription: "Rx",
    lab_result: "Lab",
  };

  // ── drawing helpers ────────────────────────────────────────────────────────
  const hRule = (y, x1 = ML, x2 = RE, color = LINE, lw = 0.3) => {
    doc
      .save()
      .moveTo(x1, y)
      .lineTo(x2, y)
      .strokeColor(color)
      .lineWidth(lw)
      .stroke()
      .restore();
  };

  const foldMark = (y) => {
    doc
      .save()
      .moveTo(ML, y)
      .lineTo(RE, y)
      .strokeColor(LINE)
      .lineWidth(0.5)
      .dash(3, { space: 3 })
      .stroke()
      .restore();
    doc
      .font("Helvetica")
      .fontSize(5.5)
      .fillColor(LINE)
      .text("FOLD", RE - 32, y - 7, { width: 32, align: "center" });
  };

  // ── derived values ─────────────────────────────────────────────────────────
  const practiceName = practice?.practice_name || "OpenVetra";
  const entityName =
    entityType === "client"
      ? `${entity.first_name} ${entity.last_name}`
      : entity.name;
  const balColor = summary.balance_due > 0 ? RED : GREEN;

  // ══════════════════════════════════════════════════════════════════════════
  // TOP THIRD  (y = 0 → 264pt) — envelope window section
  // ══════════════════════════════════════════════════════════════════════════

  // practice name header bar
  doc.rect(ML, 28, CW, 26).fill(NAVY);
  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .fillColor(WHITE)
    .text(practiceName, ML + 9, 37, { width: CW * 0.56 });
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#90cdf4")
    .text("VETERINARY STATEMENT", ML + CW * 0.56, 40, {
      width: CW * 0.44,
      align: "right",
    });

  // ── left column: practice return address (left window zone) ───────────────
  let ly = 64;
  if (location) {
    const parts = [
      location.address_line1,
      location.address_line2,
      [location.city, location.state].filter(Boolean).join(", ") +
        (location.zip_code ? ` ${location.zip_code}` : ""),
      location.phone,
    ].filter(Boolean);
    doc.font("Helvetica").fontSize(8.5).fillColor(DGRAY);
    parts.forEach((line) => {
      doc.text(line, ML + 2, ly, { width: CW * 0.44 });
      ly += 12;
    });
  }

  // ── right column: client mailing address (right window zone) ──────────────
  const COL_R = ML + CW * 0.47;
  const COL_R_W = CW * 0.53;
  let ry = 64;

  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(BLACK)
    .text(entityName, COL_R, ry, { width: COL_R_W });
  ry += 14;

  if (entityType === "client") {
    const addrLines = [
      entity.address_line1,
      entity.address_line2,
      [entity.city, entity.state].filter(Boolean).join(", ") +
        (entity.zip_code ? ` ${entity.zip_code}` : ""),
    ].filter(Boolean);
    doc.font("Helvetica").fontSize(9).fillColor(BLACK);
    addrLines.forEach((line) => {
      doc.text(line, COL_R, ry, { width: COL_R_W });
      ry += 12;
    });
  }

  // ── account summary bar — two cells: Statement Date | Amount Due ──────────
  const BAR_Y = 176;
  const HALF_W = CW / 2;

  doc.rect(ML, BAR_Y, CW, 30).fill(BG);
  hRule(BAR_Y, ML, RE, LINE, 0.5);
  hRule(BAR_Y + 30, ML, RE, LINE, 0.5);

  doc
    .save()
    .moveTo(ML + HALF_W, BAR_Y)
    .lineTo(ML + HALF_W, BAR_Y + 30)
    .strokeColor(LINE)
    .lineWidth(0.3)
    .stroke()
    .restore();

  const today = fmtLongDate(new Date());
  const cells = [
    {
      label: "STATEMENT DATE",
      value: today,
      color: BLACK,
      x: ML + 6,
      w: HALF_W - 10,
    },
    {
      label: "AMOUNT DUE",
      value: fmtAmt(summary.balance_due),
      color: balColor,
      x: ML + HALF_W + 6,
      w: HALF_W - 10,
    },
  ];
  cells.forEach((cell) => {
    doc
      .font("Helvetica")
      .fontSize(6.5)
      .fillColor(LGRAY)
      .text(cell.label, cell.x, BAR_Y + 6, { width: cell.w });
    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(cell.color)
      .text(cell.value, cell.x, BAR_Y + 16, { width: cell.w });
  });

  if (dateRange) {
    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor(LGRAY)
      .text(`Statement period: ${dateRange}`, ML + 2, BAR_Y + 38);
  }

  foldMark(FOLD1);

  // ══════════════════════════════════════════════════════════════════════════
  // MIDDLE THIRD  (y = 264 → 528pt) — charges table + summary totals
  // ══════════════════════════════════════════════════════════════════════════

  let cy = FOLD1 + 18;

  doc
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor(NAVY)
    .text("CHARGES", ML, cy);
  cy += 13;

  // column layout (total = 540pt)
  const C = {
    date: { x: ML, w: 62 },
    desc: { x: ML + 62, w: 162 },
    pat: { x: ML + 224, w: 92 },
    type: { x: ML + 316, w: 55 },
    qty: { x: ML + 371, w: 30 },
    amt: { x: ML + 401, w: RE - ML - 401 },
  };

  // table header row
  doc.rect(ML, cy, CW, 15).fill(NAVY);
  doc.font("Helvetica-Bold").fontSize(7).fillColor(WHITE);
  [
    { label: "DATE", key: "date", align: "left" },
    { label: "DESCRIPTION", key: "desc", align: "left" },
    { label: "PATIENT", key: "pat", align: "left" },
    { label: "TYPE", key: "type", align: "left" },
    { label: "QTY", key: "qty", align: "right" },
    { label: "AMOUNT", key: "amt", align: "right" },
  ].forEach(({ label, key, align }) => {
    const col = C[key];
    doc.text(label, col.x + 3, cy + 4, { width: col.w - 6, align });
  });
  cy += 15;

  // calculate how many rows fit above the pinned summary box
  const ROW_H = 14;
  // Prior balance row is shown when opening_balance is non-zero (date_from filter active with prior activity)
  const hasPriorRow = summary.opening_balance !== 0;
  const SUMMARY_H = (hasPriorRow ? 5 : 4) * ROW_H + 24; // body rows + taller balance row
  const MID_CEIL = FOLD2 - SUMMARY_H - 14;
  const maxRows = Math.max(1, Math.floor((MID_CEIL - cy) / ROW_H));
  const visible = charges.slice(0, maxRows);
  const overflow = charges.length - visible.length;

  if (charges.length === 0) {
    doc.rect(ML, cy, CW, ROW_H).fill(BG);
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(LGRAY)
      .text("No posted charges.", ML + 4, cy + 3, { width: CW });
    cy += ROW_H;
  } else {
    visible.forEach((c, i) => {
      if (i % 2 === 1) doc.rect(ML, cy, CW, ROW_H).fill(BG);
      doc.font("Helvetica").fontSize(7.5).fillColor(BLACK);
      doc.text(fmtShortDate(c.posted_at), C.date.x + 3, cy + 3, {
        width: C.date.w - 4,
      });
      doc.text((c.description || "—").slice(0, 28), C.desc.x + 3, cy + 3, {
        width: C.desc.w - 4,
      });
      doc.text((c.patient_id?.name || "—").slice(0, 14), C.pat.x + 3, cy + 3, {
        width: C.pat.w - 4,
      });
      doc.text(SOURCE_LABEL[c.source_type] || "—", C.type.x + 3, cy + 3, {
        width: C.type.w - 4,
      });
      doc.text(String(c.quantity ?? 1), C.qty.x, cy + 3, {
        width: C.qty.w - 2,
        align: "right",
      });
      doc.text(fmtAmt(c.total_amount), C.amt.x, cy + 3, {
        width: C.amt.w - 3,
        align: "right",
      });
      hRule(cy + ROW_H);
      cy += ROW_H;
    });

    if (overflow > 0) {
      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor(LGRAY)
        .text(
          `…and ${overflow} additional charge(s) not shown — see the full statement online or at the practice.`,
          ML + 3,
          cy + 3,
          { width: CW - 6 },
        );
    }
  }

  // ── summary box — right-aligned, pinned above FOLD2 ───────────────────────
  const SX = RE - 210;
  const SW = 210;
  let sy = FOLD2 - SUMMARY_H - 6;

  // hasPriorCredit / hasPriorBalance drive which reconciliation row to show:
  //   hasPriorBalance  → client had unpaid charges before this period (adds to balance)
  //   hasPriorCredit   → client had prior payments that exceed prior charges (reduces balance)
  const hasPriorBalance = hasPriorRow && summary.opening_balance > 0;
  const hasPriorCredit = hasPriorRow && summary.opening_balance < 0;

  const sumRows = [
    // Balance Forward at top — prior unpaid balance carried into this period
    ...(hasPriorBalance
      ? [
          {
            label: "Balance Forward",
            value: fmtAmt(summary.opening_balance),
            bold: false,
            vc: BLACK,
          },
        ]
      : []),
    {
      label: "Subtotal",
      value: fmtAmt(summary.subtotal),
      bold: false,
      vc: BLACK,
    },
    { label: "Tax", value: fmtAmt(summary.tax_total), bold: false, vc: BLACK },
    {
      label: hasPriorRow ? "Period Charges" : "Total Charges",
      value: fmtAmt(summary.total_charges),
      bold: true,
      vc: BLACK,
    },
    {
      label: hasPriorRow ? "Period Payments" : "Payments Applied",
      value: fmtAmt(summary.total_payments),
      bold: false,
      vc: BLACK,
    },
    // Prior Payments Applied at bottom — prior credit reduces balance,
    // shown as a positive number so math reads: charges - payments - prior credit = balance
    ...(hasPriorCredit
      ? [
          {
            label: "Prior Payments Applied",
            value: fmtAmt(Math.abs(summary.opening_balance)),
            bold: false,
            vc: BLACK,
          },
        ]
      : []),
  ];

  doc.rect(SX, sy, SW, SUMMARY_H).strokeColor(LINE).lineWidth(0.5).stroke();

  sumRows.forEach((row, i) => {
    if (i % 2 === 0) doc.rect(SX, sy, SW, ROW_H).fill(BG);
    doc
      .font(row.bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(8.5)
      .fillColor(BLACK)
      .text(row.label, SX + 8, sy + 3, { width: SW * 0.55 });
    doc
      .font(row.bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(8.5)
      .fillColor(row.vc)
      .text(row.value, SX + SW * 0.55, sy + 3, {
        width: SW * 0.45 - 6,
        align: "right",
      });
    hRule(sy + ROW_H, SX, SX + SW);
    sy += ROW_H;
  });

  // balance due — highlighted final row
  const balBg = summary.balance_due > 0 ? "#fff5f5" : "#f0fff4";
  const balBdr = summary.balance_due > 0 ? "#fc8181" : "#68d391";
  doc.rect(SX, sy, SW, 24).fill(balBg);
  hRule(sy, SX, SX + SW, balBdr, 1);
  hRule(sy + 24, SX, SX + SW, balBdr, 0.5);
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(balColor)
    .text("BALANCE DUE", SX + 8, sy + 6, { width: SW * 0.55 })
    .text(fmtAmt(summary.balance_due), SX + SW * 0.55, sy + 6, {
      width: SW * 0.45 - 6,
      align: "right",
    });

  foldMark(FOLD2);

  // ══════════════════════════════════════════════════════════════════════════
  // BOTTOM THIRD  (y = 528 → 792pt) — remittance stub
  // ══════════════════════════════════════════════════════════════════════════

  // detach instruction header
  doc.rect(ML, FOLD2 + 8, CW, 17).fill(BG);
  hRule(FOLD2 + 8, ML, RE, LINE, 0.4);
  hRule(FOLD2 + 25, ML, RE, LINE, 0.4);
  doc
    .font("Helvetica")
    .fontSize(7)
    .fillColor(LGRAY)
    .text(
      "PLEASE DETACH AND RETURN THIS PORTION WITH YOUR PAYMENT",
      ML,
      FOLD2 + 14,
      { width: CW, align: "center" },
    );

  const STUB_Y = FOLD2 + 36;

  // left: practice return address
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(NAVY)
    .text(practiceName, ML, STUB_Y);
  let ay = STUB_Y + 15;
  if (location) {
    doc.font("Helvetica").fontSize(8.5).fillColor(DGRAY);
    [
      location.address_line1,
      location.address_line2,
      [location.city, location.state].filter(Boolean).join(", ") +
        (location.zip_code ? ` ${location.zip_code}` : ""),
      location.phone,
    ]
      .filter(Boolean)
      .forEach((l) => {
        doc.text(l, ML, ay, { width: CW * 0.44 });
        ay += 12;
      });
  }

  // right: remittance / payment box
  const PB_X = ML + CW * 0.5;
  const PB_W = CW * 0.5;
  doc
    .rect(PB_X, STUB_Y - 4, PB_W, 122)
    .strokeColor(LINE)
    .lineWidth(0.5)
    .stroke();

  let pb = STUB_Y + 6;

  doc
    .font("Helvetica")
    .fontSize(7)
    .fillColor(LGRAY)
    .text("BILL TO", PB_X + 8, pb);
  pb += 11;
  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor(BLACK)
    .text(entityName, PB_X + 8, pb, { width: PB_W - 16 });
  pb += 16;

  hRule(pb, PB_X + 4, PB_X + PB_W - 4, LINE, 0.3);
  pb += 8;

  doc
    .font("Helvetica")
    .fontSize(7)
    .fillColor(LGRAY)
    .text("AMOUNT DUE", PB_X + 8, pb);
  pb += 11;
  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor(balColor)
    .text(fmtAmt(summary.balance_due), PB_X + 8, pb);
  pb += 22;

  hRule(pb, PB_X + 4, PB_X + PB_W - 4, LINE, 0.3);
  pb += 8;

  doc
    .font("Helvetica")
    .fontSize(7)
    .fillColor(LGRAY)
    .text("AMOUNT ENCLOSED", PB_X + 8, pb);
  pb += 11;
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(BLACK)
    .text("$___________________________", PB_X + 8, pb);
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

  const { date_from, date_to, visit_id } = req.query;
  const { charges, payments, summary } = await buildStatement(
    { client_id: req.params.clientId },
    { client_id: req.params.clientId },
    { date_from, date_to, visit_id },
  );

  res.json({ client, charges, payments, summary });
});

// ─── CLIENT STATEMENT (PDF) ───────────────────────────────────────────────────
// @desc    Generate and stream a PDF statement for a client
// @route   GET /api/v1/invoices/client/:clientId/pdf
// @access  Admin, Super User, Veterinarian, Receptionist
const getClientStatementPDF = asyncHandler(async (req, res) => {
  const [client, practice, location] = await Promise.all([
    Client.findById(req.params.clientId),
    PracticeSettings.findOne(),
    Location.findOne({ is_active: true }).sort({ createdAt: 1 }),
  ]);
  if (!client) {
    res.status(404);
    throw new Error("Client not found");
  }

  const { date_from, date_to, visit_id } = req.query;
  const { charges, payments, summary } = await buildStatement(
    { client_id: req.params.clientId },
    { client_id: req.params.clientId },
    { date_from, date_to, visit_id },
  );

  let dateRange = null;
  if (date_from || date_to) {
    const from = date_from
      ? new Date(date_from).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : null;
    const to = date_to
      ? new Date(date_to).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : null;
    dateRange = [from && `From ${from}`, to && `To ${to}`]
      .filter(Boolean)
      .join("  ·  ");
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="statement-client-${req.params.clientId}.pdf"`,
  );

  const doc = new PDFDocument({
    size: "LETTER",
    margin: 0,
    info: {
      Title: "Veterinary Statement",
      Author: practice?.practice_name || "OpenVetra",
    },
  });
  doc.pipe(res);
  buildStatementPDF(doc, {
    practice,
    location,
    entity: client,
    entityType: "client",
    charges,
    payments,
    summary,
    dateRange,
  });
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

  const { date_from, date_to, visit_id } = req.query;
  const { charges, payments, summary } = await buildStatement(
    { patient_id: req.params.patientId },
    { patient_id: req.params.patientId },
    { date_from, date_to, visit_id },
  );

  res.json({ patient, charges, payments, summary });
});

// ─── PATIENT STATEMENT (PDF) ──────────────────────────────────────────────────
// @desc    Generate and stream a PDF statement scoped to a patient
// @route   GET /api/v1/invoices/patient/:patientId/pdf
// @access  Admin, Super User, Veterinarian, Receptionist
const getPatientStatementPDF = asyncHandler(async (req, res) => {
  const [patient, practice, location] = await Promise.all([
    Patient.findById(req.params.patientId),
    PracticeSettings.findOne(),
    Location.findOne({ is_active: true }).sort({ createdAt: 1 }),
  ]);
  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  const { date_from, date_to, visit_id } = req.query;
  const { charges, payments, summary } = await buildStatement(
    { patient_id: req.params.patientId },
    { patient_id: req.params.patientId },
    { date_from, date_to, visit_id },
  );

  let dateRange = null;
  if (date_from || date_to) {
    const from = date_from
      ? new Date(date_from).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : null;
    const to = date_to
      ? new Date(date_to).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : null;
    dateRange = [from && `From ${from}`, to && `To ${to}`]
      .filter(Boolean)
      .join("  ·  ");
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="statement-patient-${req.params.patientId}.pdf"`,
  );

  const doc = new PDFDocument({
    size: "LETTER",
    margin: 0,
    info: {
      Title: "Veterinary Statement",
      Author: practice?.practice_name || "OpenVetra",
    },
  });
  doc.pipe(res);
  buildStatementPDF(doc, {
    practice,
    location,
    entity: patient,
    entityType: "patient",
    charges,
    payments,
    summary,
    dateRange,
  });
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

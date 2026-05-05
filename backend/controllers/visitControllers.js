import asyncHandler from "express-async-handler";
import PDFDocument from "pdfkit";
import Visit from "../models/visitModel.js";
import Appointment from "../models/appointmentModel.js";
import Patient from "../models/patientModel.js";
import Client from "../models/clientModel.js";
import Location from "../models/locationModel.js";
import Person from "../models/personModel.js";
import Diagnosis from "../models/diagnosisModel.js";
import Prescription from "../models/prescriptionModel.js";
import Vaccination from "../models/vaccinationModel.js";
import LabOrder from "../models/labOrderModel.js";
import PracticeSettings from "../models/practiceSettingsModel.js";

// ─── PDF HELPERS ──────────────────────────────────────────────────────────────

/**
 * Strip HTML tags from Quill rich-text output, converting block-level
 * tags to newlines first so the plain text is readable in the PDF.
 */
const _decodeEntities = (str) =>
  str
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

/**
 * Return true if the Quill HTML has any visible text content.
 */
const htmlHasContent = (html) => {
  if (!html || html === "<p><br></p>") return false;
  return (
    html
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .trim().length > 0
  );
};

/**
 * Walk the HTML token-by-token and inject list markers as plain text
 * immediately after each <li> opening tag. Supports nested lists.
 *   <ul> items get:  "• "
 *   <ol> items get:  "1. ", "2. ", … (per nesting level)
 */
const _injectListPrefixes = (html) => {
  const parts = [];
  const listStack = []; // each entry: { type: 'ol'|'ul', count: 0 }
  const re = /<(\/?)(\w+)([^>]*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const [full, closing, tagNameRaw, , text] = m;
    if (text !== undefined) {
      parts.push(text);
      continue;
    }
    const tag = tagNameRaw.toLowerCase();
    if (closing) {
      if (tag === "ol" || tag === "ul") listStack.pop();
      parts.push(full);
    } else if (tag === "ol") {
      listStack.push({ type: "ol", count: 0 });
      parts.push(full);
    } else if (tag === "ul") {
      listStack.push({ type: "ul", count: 0 });
      parts.push(full);
    } else if (tag === "li") {
      const ctx = listStack[listStack.length - 1];
      if (ctx && ctx.type === "ol") {
        ctx.count++;
        parts.push(full + `${ctx.count}. `);
      } else {
        parts.push(full + "\u2022 ");
      }
    } else {
      parts.push(full);
    }
  }
  return parts.join("");
};

/**
 * Parse Quill HTML into an array of paragraphs, each being an array of
 * styled text segments: { text, bold, italic, underline }.
 */
const parseHtmlSegments = (html) => {
  if (!htmlHasContent(html)) return [];

  const processed = _injectListPrefixes(html);

  const normalized = processed
    .replace(/<\/p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/[uo]l>/gi, "") // strip </ul> and </ol>
    .replace(/<[uo]l[^>]*>/gi, "") // strip <ul> and <ol>
    .replace(/<li[^>]*>/gi, ""); // strip <li> opening tags (prefix already injected)

  const paragraphs = [];
  for (const paraHtml of normalized.split("\n")) {
    const visible = paraHtml
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .trim();

    if (!visible) {
      // Preserve blank lines as null markers, but don't stack more than one.
      if (paragraphs.length > 0 && paragraphs[paragraphs.length - 1] !== null) {
        paragraphs.push(null);
      }
      continue;
    }

    const segments = [];
    const stack = [{ bold: false, italic: false, underline: false }];
    const tokenRe = /(<[^>]+>)|([^<]+)/g;
    let m;
    while ((m = tokenRe.exec(paraHtml)) !== null) {
      if (m[1]) {
        const tag = m[1].toLowerCase();
        const cur = { ...stack[stack.length - 1] };
        if (/<(strong|b)[\s/>]/.test(tag)) {
          stack.push({ ...cur, bold: true });
        } else if (/<(em|i)[\s/>]/.test(tag)) {
          stack.push({ ...cur, italic: true });
        } else if (/<u[\s/>]/.test(tag)) {
          stack.push({ ...cur, underline: true });
        } else if (/^<\//.test(tag)) {
          if (stack.length > 1) stack.pop();
        }
      } else if (m[2]) {
        const text = _decodeEntities(m[2]);
        if (text) segments.push({ text, ...stack[stack.length - 1] });
      }
    }
    if (segments.length) paragraphs.push(segments);
  }

  return paragraphs;
};

const _fontForStyle = (bold, italic) => {
  if (bold && italic) return "Helvetica-BoldOblique";
  if (bold) return "Helvetica-Bold";
  if (italic) return "Helvetica-Oblique";
  return "Helvetica";
};

/**
 * Render Quill HTML with inline bold/italic/underline into the PDFDocument.
 * Returns the new Y position after rendering.
 */
const renderHtmlContent = (doc, html, x, startY, width, fontSize = 8.5) => {
  const paragraphs = parseHtmlSegments(html);
  if (!paragraphs.length) return startY;

  const lineHeight = fontSize * 1.2;

  let y = startY;
  for (const segments of paragraphs) {
    // null = blank line spacer preserved from an empty paragraph
    if (segments === null) {
      y += lineHeight;
      continue;
    }

    const nonEmpty = segments.filter((s) => s.text.length > 0);
    if (!nonEmpty.length) continue;

    // Render each segment. Only the first call gets explicit (x, y) coordinates;
    // the rest continue inline. After the final segment (continued: false)
    // PDFKit advances doc.y to the end of the rendered block.
    for (let i = 0; i < nonEmpty.length; i++) {
      const { text, bold, italic, underline } = nonEmpty[i];
      const isLast = i === nonEmpty.length - 1;
      doc.font(_fontForStyle(bold, italic)).fontSize(fontSize).fillColor(DARK);
      const opts = { continued: !isLast, underline: !!underline, width };
      if (i === 0) {
        doc.text(text, x, y, opts);
      } else {
        doc.text(text, opts);
      }
    }
    // After the inline chain closes, doc.y is at the baseline of the last line.
    // Add a small inter-paragraph gap.
    y = doc.y + 3;
  }

  return y;
};

// Keep a plain-text fallback used for non-SOAP string values (e.g. chiefComplaint height estimation)
const htmlToText = (html) => {
  if (!html || html === "<p><br></p>") return "";
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

const fmt = (d) => {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const fmtDt = (d) => {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

// ─── PDF LAYOUT CONSTANTS ─────────────────────────────────────────────────────
const NAVY = "#1a3a5c";
const DARK = "#212529";
const MUTED = "#6c757d";
const LIGHT_BG = "#f8f9fa";
const BORDER = "#dee2e6";
const ML = 36;
const MR = 36;
const MT = 36;
const PAGE_W = 612;
const PAGE_H = 792;
const CW = PAGE_W - ML - MR; // 540pt

/**
 * Build the Visit Summary PDF into the supplied PDFDocument.
 * `data` shape:
 * { practice, visit, appointment, patient, client,
 *   locationName, providerName,
 *   diagnoses, prescriptions, vaccinations, labOrders }
 */
const buildVisitSummaryPDF = (doc, data) => {
  const {
    practice,
    visit,
    appointment,
    patient,
    client,
    locationName,
    providerName,
    diagnoses,
    prescriptions,
    vaccinations,
    labOrders,
  } = data;

  // ── helpers ────────────────────────────────────────────────────────────────

  const practiceName = practice?.practice_name ?? "OpenVetra";

  // Track current Y so sections stack naturally; also supports page breaks.
  let y = MT;

  const checkPageBreak = (neededHeight = 60) => {
    if (y + neededHeight > PAGE_H - 54) {
      // 54pt bottom margin reserved for footer
      doc.addPage();
      y = MT;
    }
  };

  // Horizontal rule
  const rule = (color = BORDER, thickness = 0.5) => {
    doc
      .moveTo(ML, y)
      .lineTo(ML + CW, y)
      .strokeColor(color)
      .lineWidth(thickness)
      .stroke();
  };

  // Section heading
  const sectionHeading = (label) => {
    checkPageBreak(30);
    y += 6;
    doc.rect(ML, y, CW, 18).fill(LIGHT_BG);
    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(NAVY)
      .text(label.toUpperCase(), ML + 6, y + 5);
    y += 22;
  };

  // Two-column label-value row
  const kvRow = (label, value, lw = 120) => {
    checkPageBreak(14);
    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(label, ML, y, { width: lw });
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(value || "—", ML + lw, y, { width: CW - lw });
    y += 14;
  };

  // ── footer (drawn on every page via the final buffered-page loop) ──────────
  const drawFooter = () => {
    const fy = PAGE_H - 36;
    // Temporarily disable the bottom margin so PDFKit's overflow check doesn't
    // fire when we draw below maxY (PAGE_H - bottomMargin = 738).
    const savedBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;

    doc
      .moveTo(ML, fy - 6)
      .lineTo(ML + CW, fy - 6)
      .strokeColor(BORDER)
      .lineWidth(0.5)
      .stroke();

    const left = `Date: ${fmt(visit.visit_date)}`;
    const right = `Provider: ${providerName || "—"}`;

    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor(MUTED)
      .text(left, ML, fy - 2, { width: CW / 2 })
      .text(right, ML + CW / 2, fy - 2, { width: CW / 2, align: "right" });

    doc.page.margins.bottom = savedBottom;
  };

  // ── PAGE 1 ────────────────────────────────────────────────────────────────

  // --- Header bar ---
  doc.rect(ML, y, CW, 28).fill(NAVY);
  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor("#ffffff")
    .text(practiceName, ML + 10, y + 8, { width: CW / 2 });
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor("#ffffff")
    .text("CLINICAL VISIT SUMMARY", ML + CW / 2, y + 10, {
      width: CW / 2,
      align: "right",
    });
  y += 36;

  // --- Patient Panel ---
  sectionHeading("Patient");

  const patientName = patient?.name ?? "Unknown Patient";
  const species = patient?.species
    ? patient.species.charAt(0).toUpperCase() + patient.species.slice(1)
    : null;
  const breed = patient?.breed ?? null;
  const speciesBreed = [species, breed].filter(Boolean).join(" · ");

  const sexMap = { male: "Male", female: "Female", unknown: "Unknown" };
  const sexLabel = sexMap[patient?.sex] ?? null;
  const alteredLabel =
    patient?.is_altered != null
      ? patient.is_altered
        ? "Altered"
        : "Intact"
      : null;
  const sexAlteredLabel = [sexLabel, alteredLabel].filter(Boolean).join(", ");

  const col1End = ML + CW / 2 - 10;
  const col2Start = ML + CW / 2 + 10;
  const col2W = CW / 2 - 10;

  const yBefore = y;

  // Left col
  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .fillColor(DARK)
    .text(patientName, ML, y, { width: CW / 2 - 10 });
  y += 15;
  if (speciesBreed) {
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(MUTED)
      .text(speciesBreed, ML, y, { width: CW / 2 - 10 });
    y += 13;
  }
  if (sexAlteredLabel) {
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(sexAlteredLabel, ML, y, { width: CW / 2 - 10 });
    y += 13;
  }
  if (patient?.date_of_birth) {
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(`DOB: ${fmt(patient.date_of_birth)}`, ML, y, {
        width: CW / 2 - 10,
      });
    y += 13;
  }
  if (patient?.microchip_number) {
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(`Microchip: ${patient.microchip_number}`, ML, y, {
        width: CW / 2 - 10,
      });
    y += 13;
  }
  if (patient?.color) {
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(`Color: ${patient.color}`, ML, y, { width: CW / 2 - 10 });
    y += 13;
  }

  const yAfterLeft = y;

  // Right col — starts at same Y as left
  let yRight = yBefore;
  const clientName = client ? `${client.first_name} ${client.last_name}` : null;
  if (clientName) {
    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor(DARK)
      .text("Client", col2Start, yRight, { width: col2W });
    yRight += 12;
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(clientName, col2Start, yRight, { width: col2W });
    yRight += 12;
    if (client.phone) {
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor(MUTED)
        .text(client.phone, col2Start, yRight, { width: col2W });
      yRight += 11;
    }
    if (client.email) {
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor(MUTED)
        .text(client.email, col2Start, yRight, { width: col2W });
      yRight += 11;
    }
    const addrParts = [
      client.address_line1,
      client.address_line2,
      [client.city, client.state, client.zip_code].filter(Boolean).join(", "),
    ].filter(Boolean);
    if (addrParts.length) {
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor(MUTED)
        .text(addrParts.join("\n"), col2Start, yRight, { width: col2W });
      yRight += addrParts.length * 11;
    }
  }

  y = Math.max(yAfterLeft, yRight) + 8;

  // Thin divider between patient panel and appointment context
  rule();
  y += 10;

  // --- Appointment & Visit Context ---
  sectionHeading("Appointment & Visit");

  const col1W = CW / 2 - 10;
  const LW = 100; // label column width inside each half

  // Left: appointment details
  const APPT_TYPE_LABELS = {
    wellness: "Wellness",
    sick: "Sick Visit",
    surgery: "Surgery",
    dental: "Dental",
    "follow-up": "Follow-Up",
    vaccine: "Vaccine",
    other: "Other",
  };

  let yL = y;
  let yR = y;
  const apptFields = [
    ["Date", appointment ? fmtDt(appointment.scheduled_at) : null],
    [
      "Type",
      appointment?.appointment_type
        ? (APPT_TYPE_LABELS[appointment.appointment_type] ??
          appointment.appointment_type)
        : null,
    ],
    [
      "Duration",
      appointment ? `${appointment.duration_minutes ?? 30} min` : null,
    ],
  ];
  for (const [label, val] of apptFields) {
    if (!val) continue;
    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(label, ML, yL, { width: LW });
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(val, ML + LW, yL, { width: col1W - LW });
    yL += 14;
  }

  // Right: visit details
  const visitFields = [
    ["Provider", providerName],
    ["Location", locationName],
  ];
  for (const [label, val] of visitFields) {
    if (!val) continue;
    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(label, col2Start, yR, { width: LW });
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor(DARK)
      .text(val, col2Start + LW, yR, { width: col2W - LW });
    yR += 14;
  }

  y = Math.max(yL, yR) + 6;

  // --- Chief Complaint ---
  sectionHeading("Chief Complaint");
  const chiefComplaintText = visit.chief_complaint ?? "—";
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(DARK)
    .text(chiefComplaintText, ML, y, { width: CW });
  y +=
    doc.heightOfString(chiefComplaintText, {
      width: CW,
      font: "Helvetica",
      fontSize: 9,
    }) + 12;

  // --- Vitals ---
  sectionHeading("Vitals");

  const vitalsBoxes = [
    {
      label: "Weight",
      value: visit.weight_kg != null ? `${visit.weight_kg} kg` : "—",
    },
    {
      label: "Temp",
      value: visit.temperature_c != null ? `${visit.temperature_c} °C` : "—",
    },
    {
      label: "Heart Rate",
      value: visit.heart_rate_bpm != null ? `${visit.heart_rate_bpm} bpm` : "—",
    },
    {
      label: "Resp Rate",
      value:
        visit.respiratory_rate != null ? `${visit.respiratory_rate} /min` : "—",
    },
  ];

  const boxH = 32;
  const narrowW = (CW - 8 * 3) / 4; // four equal boxes with 3 gaps
  let bx = ML;

  for (const box of vitalsBoxes) {
    doc.rect(bx, y, narrowW, boxH).strokeColor(BORDER).lineWidth(0.5).stroke();
    doc
      .font("Helvetica-Bold")
      .fontSize(6.5)
      .fillColor(MUTED)
      .text(box.label.toUpperCase(), bx + 4, y + 4, { width: narrowW - 8 });
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor(DARK)
      .text(box.value, bx + 4, y + 15, {
        width: narrowW - 8,
        lineBreak: false,
      });
    bx += narrowW + 8;
  }

  y += boxH + 12;

  // --- SOAP Notes ---
  const soapSections = [
    { label: "Subjective", value: visit.subjective },
    { label: "Objective", value: visit.objective },
    { label: "Assessment", value: visit.assessment },
    { label: "Plan", value: visit.plan },
    { label: "Additional Notes", value: visit.additional_notes },
  ];

  const hasSoap = soapSections.some((s) => htmlHasContent(s.value));

  if (hasSoap) {
    sectionHeading("SOAP Notes");
    for (const { label, value } of soapSections) {
      if (!htmlHasContent(value)) continue;
      checkPageBreak(40);
      doc
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .fillColor(NAVY)
        .text(label, ML, y);
      y += 13;
      checkPageBreak(30);
      y = renderHtmlContent(doc, value, ML, y, CW, 8.5);
      y += 6;
    }
  }

  // --- Clinical Items ---

  // Diagnoses
  if (diagnoses.length > 0) {
    sectionHeading("Diagnoses");
    // Column widths: code, description, nature, status, date
    const dCols = [60, 220, 80, 80, 100];
    const dHeaders = ["Code", "Description", "Nature", "Status", "Date"];
    checkPageBreak(18);

    // Header row
    let cx = ML;
    for (let i = 0; i < dHeaders.length; i++) {
      doc
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .fillColor(NAVY)
        .text(dHeaders[i], cx, y, { width: dCols[i] });
      cx += dCols[i];
    }
    y += 12;
    rule(BORDER, 0.5);
    y += 4;

    for (const dx of diagnoses) {
      checkPageBreak(14);
      cx = ML;
      const DX_NATURE = {
        acute: "Acute",
        chronic: "Chronic",
        "self-limiting": "Self-Limiting",
      };
      const DX_STATUS = {
        working: "Working",
        confirmed: "Confirmed",
        resolved: "Resolved",
        "in error": "In Error",
      };
      const row = [
        dx.code ?? "—",
        dx.description ?? "—",
        dx.nature ? (DX_NATURE[dx.nature] ?? dx.nature) : "—",
        dx.status ? (DX_STATUS[dx.status] ?? dx.status) : "—",
        fmt(dx.diagnosed_at),
      ];
      for (let i = 0; i < row.length; i++) {
        doc
          .font("Helvetica")
          .fontSize(8)
          .fillColor(DARK)
          .text(row[i], cx, y, { width: dCols[i], lineBreak: false });
        cx += dCols[i];
      }
      y += 13;
    }
    y += 4;
  }

  // Prescriptions
  if (prescriptions.length > 0) {
    sectionHeading("Prescriptions");
    const rCols = [130, 80, 90, 70, 100, 70];
    const rHeaders = [
      "Medication",
      "Dosage",
      "Frequency",
      "Route",
      "Duration",
      "Status",
    ];
    checkPageBreak(18);

    let cx = ML;
    for (let i = 0; i < rHeaders.length; i++) {
      doc
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .fillColor(NAVY)
        .text(rHeaders[i], cx, y, { width: rCols[i] });
      cx += rCols[i];
    }
    y += 12;
    rule(BORDER, 0.5);
    y += 4;

    for (const rx of prescriptions) {
      checkPageBreak(14);
      cx = ML;
      const dur =
        rx.start_date && rx.end_date
          ? `${fmt(rx.start_date)} – ${fmt(rx.end_date)}`
          : rx.start_date
            ? `From ${fmt(rx.start_date)}`
            : "—";
      const RX_STATUS = {
        active: "Active",
        completed: "Completed",
        discontinued: "Discontinued",
        "in error": "In Error",
      };
      const row = [
        rx.medication_name ?? "—",
        rx.dosage ?? "—",
        rx.frequency ?? "—",
        rx.route ?? "—",
        dur,
        rx.status ? (RX_STATUS[rx.status] ?? rx.status) : "—",
      ];
      for (let i = 0; i < row.length; i++) {
        doc
          .font("Helvetica")
          .fontSize(8)
          .fillColor(DARK)
          .text(row[i], cx, y, { width: rCols[i], lineBreak: false });
        cx += rCols[i];
      }
      y += 13;
    }
    y += 4;
  }

  // Vaccinations
  if (vaccinations.length > 0) {
    sectionHeading("Vaccinations");
    const vCols = [150, 110, 80, 100, 100];
    const vHeaders = [
      "Vaccine",
      "Manufacturer",
      "Lot #",
      "Administered",
      "Due Date",
    ];
    checkPageBreak(18);

    let cx = ML;
    for (let i = 0; i < vHeaders.length; i++) {
      doc
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .fillColor(NAVY)
        .text(vHeaders[i], cx, y, { width: vCols[i] });
      cx += vCols[i];
    }
    y += 12;
    rule(BORDER, 0.5);
    y += 4;

    for (const vx of vaccinations) {
      checkPageBreak(14);
      cx = ML;
      const row = [
        vx.vaccine_name ?? "—",
        vx.manufacturer ?? "—",
        vx.lot_number ?? "—",
        fmt(vx.administered_at),
        fmt(vx.due_date),
      ];
      for (let i = 0; i < row.length; i++) {
        doc
          .font("Helvetica")
          .fontSize(8)
          .fillColor(DARK)
          .text(row[i], cx, y, { width: vCols[i], lineBreak: false });
        cx += vCols[i];
      }
      y += 13;
    }
    y += 4;
  }

  // Lab Orders
  if (labOrders.length > 0) {
    sectionHeading("Lab Orders");
    const lCols = [140, 80, 60, 110, 80, 70];
    const lHeaders = [
      "Test",
      "Result",
      "Unit",
      "Reference Range",
      "Status",
      "Collected",
    ];
    checkPageBreak(18);

    let cx = ML;
    for (let i = 0; i < lHeaders.length; i++) {
      doc
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .fillColor(NAVY)
        .text(lHeaders[i], cx, y, { width: lCols[i] });
      cx += lCols[i];
    }
    y += 12;
    rule(BORDER, 0.5);
    y += 4;

    for (const lo of labOrders) {
      checkPageBreak(14);
      cx = ML;
      const LAB_STATUS = {
        pending: "Pending",
        final: "Final",
        corrected: "Corrected",
        "in error": "In Error",
      };
      const row = [
        lo.test_name ?? "—",
        lo.result_value ?? "—",
        lo.unit ?? "—",
        lo.reference_range ?? "—",
        lo.status ? (LAB_STATUS[lo.status] ?? lo.status) : "—",
        fmt(lo.collected_at),
      ];
      for (let i = 0; i < row.length; i++) {
        doc
          .font("Helvetica")
          .fontSize(8)
          .fillColor(DARK)
          .text(row[i], cx, y, { width: lCols[i], lineBreak: false });
        cx += lCols[i];
      }
      y += 13;
    }
    y += 4;
  }

  // Draw footer on all pages
  const totalPages = doc.bufferedPageRange ? doc.bufferedPageRange().count : 1;
  for (let i = 0; i < totalPages; i++) {
    doc.switchToPage(i);
    drawFooter();
  }
};

// ─── GET VISIT SUMMARY PDF ────────────────────────────────────────────────────
// @desc    Generate and stream a Clinical Visit Summary PDF
// @route   GET /api/v1/visits/:id/pdf
// @access  Admin, Veterinarian, Vet Tech
const getVisitSummaryPDF = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id);
  if (!visit) {
    res.status(404);
    throw new Error("Visit not found");
  }

  // Fetch all related documents in parallel
  const [
    appointment,
    patient,
    practice,
    diagnoses,
    prescriptions,
    vaccinations,
    labOrders,
  ] = await Promise.all([
    visit.appointment_id
      ? Appointment.findById(visit.appointment_id)
      : Promise.resolve(null),
    Patient.findById(visit.patient_id),
    PracticeSettings.findOne(),
    Diagnosis.find({ visit_id: visit._id, status: { $ne: "in error" } }).sort({
      diagnosed_at: 1,
    }),
    Prescription.find({
      visit_id: visit._id,
      status: { $ne: "in error" },
    }).sort({ start_date: 1 }),
    Vaccination.find({ visit_id: visit._id, status: { $ne: "in error" } }).sort(
      { administered_at: 1 },
    ),
    LabOrder.find({ visit_id: visit._id, status: { $ne: "in error" } }).sort({
      collected_at: 1,
    }),
  ]);

  // Client and location can be fetched once we have patient
  const [client, locationDoc, providerPerson] = await Promise.all([
    patient?.primary_client_id
      ? Client.findById(patient.primary_client_id)
      : Promise.resolve(null),
    visit.location_id
      ? Location.findById(visit.location_id)
      : Promise.resolve(null),
    visit.rendering_provider_id
      ? Person.findOne({ user_id: visit.rendering_provider_id })
      : appointment?.provider_id
        ? Person.findOne({ user_id: appointment.provider_id })
        : Promise.resolve(null),
  ]);

  const locationName = locationDoc?.name ?? null;
  const providerName =
    providerPerson?.display_name ?? providerPerson?.full_name ?? null;

  const patientName = patient?.name ?? "patient";
  const fileName = `visit-summary-${visit._id}.pdf`;

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);

  const doc = new PDFDocument({
    size: "LETTER",
    margins: { top: MT, bottom: 54, left: ML, right: MR },
    bufferPages: true,
    info: {
      Title: `Clinical Visit Summary — ${patientName}`,
      Author: practice?.practice_name ?? "OpenVetra",
      CreationDate: new Date(),
    },
  });

  doc.pipe(res);

  buildVisitSummaryPDF(doc, {
    practice,
    visit,
    appointment,
    patient,
    client,
    locationName,
    providerName,
    diagnoses,
    prescriptions,
    vaccinations,
    labOrders,
  });

  doc.end();
});

// ─── CREATE VISIT ─────────────────────────────────────────────────────────────
// @desc    Create a new visit record
// @route   POST /api/v1/visits/
// @access  Admin, Super User, Veterinarian, Vet Tech
const createVisit = asyncHandler(async (req, res) => {
  const {
    patient_id,
    appointment_id,
    location_id,
    rendering_provider_id,
    visit_date,
    chief_complaint,
    weight_kg,
    temperature_c,
    heart_rate_bpm,
    respiratory_rate,
    subjective,
    objective,
    assessment,
    plan,
    additional_notes,
    status,
  } = req.body;

  if (!appointment_id) {
    res.status(400);
    throw new Error(
      "Appointment is required. All visits must be linked to an appointment.",
    );
  }

  const visit = new Visit({
    patient_id,
    appointment_id,
    location_id,
    rendering_provider_id,
    visit_date,
    chief_complaint,
    weight_kg,
    temperature_c,
    heart_rate_bpm,
    respiratory_rate,
    subjective,
    objective,
    assessment,
    plan,
    additional_notes,
    status,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  visit._changedBy = req.user._id;
  await visit.save();

  res.status(201).json(visit);
});

// ─── LIST ALL VISITS ──────────────────────────────────────────────────────────
// ─── LIST ALL VISITS ──────────────────────────────────────────────────────────
// @desc    Get all visits, with optional query filters:
//            ?date=YYYY-MM-DD  — visits whose visit_date falls on that calendar day
// @route   GET /api/v1/visits/
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVisits = asyncHandler(async (req, res) => {
  const filter = {};

  if (req.query.start && req.query.end) {
    const start = new Date(req.query.start);
    const end = new Date(req.query.end);
    if (!isNaN(start) && !isNaN(end)) {
      filter.visit_date = { $gte: start, $lte: end };
    }
  } else if (req.query.date) {
    const day = new Date(req.query.date);
    if (!isNaN(day.getTime())) {
      const start = new Date(day);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(day);
      end.setUTCHours(23, 59, 59, 999);
      filter.visit_date = { $gte: start, $lte: end };
    }
  }

  const visits = await Visit.find(filter).sort({ visit_date: -1 });
  res.json(visits);
});

// ─── GET VISIT BY ID ──────────────────────────────────────────────────────────
// @desc    Get a single visit by ID
// @route   GET /api/v1/visits/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVisitById = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id);

  if (!visit) {
    res.status(404);
    throw new Error("Visit not found");
  }

  res.json(visit);
});

// ─── UPDATE VISIT ─────────────────────────────────────────────────────────────
// @desc    Update a visit record
// @route   PUT /api/v1/visits/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const updateVisit = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id);

  if (!visit) {
    res.status(404);
    throw new Error("Visit not found");
  }

  const {
    appointment_id,
    location_id,
    rendering_provider_id,
    visit_date,
    chief_complaint,
    weight_kg,
    temperature_c,
    heart_rate_bpm,
    respiratory_rate,
    subjective,
    objective,
    assessment,
    plan,
    additional_notes,
  } = req.body;

  if (appointment_id !== undefined && appointment_id)
    visit.appointment_id = appointment_id;
  if (location_id !== undefined) visit.location_id = location_id;
  if (rendering_provider_id !== undefined)
    visit.rendering_provider_id = rendering_provider_id || undefined;
  if (visit_date !== undefined) visit.visit_date = visit_date;
  if (chief_complaint !== undefined)
    visit.chief_complaint = chief_complaint || undefined;
  if (weight_kg !== undefined) visit.weight_kg = weight_kg ?? undefined;
  if (temperature_c !== undefined)
    visit.temperature_c = temperature_c ?? undefined;
  if (heart_rate_bpm !== undefined)
    visit.heart_rate_bpm = heart_rate_bpm ?? undefined;
  if (respiratory_rate !== undefined)
    visit.respiratory_rate = respiratory_rate ?? undefined;
  if (subjective !== undefined) visit.subjective = subjective || undefined;
  if (objective !== undefined) visit.objective = objective || undefined;
  if (assessment !== undefined) visit.assessment = assessment || undefined;
  if (plan !== undefined) visit.plan = plan || undefined;
  if (additional_notes !== undefined)
    visit.additional_notes = additional_notes || undefined;

  visit.updated_by = req.user._id;
  visit._changedBy = req.user._id;
  await visit.save();

  res.json(visit);
});

// ─── SIGN OFF VISIT ───────────────────────────────────────────────────────────
// @desc    Sign off on a visit (finalizes the encounter)
// @route   PUT /api/v1/visits/:id/sign-off
// @access  Admin, Veterinarian — restricted to the rendering provider or admin
const signOffVisit = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id);

  if (!visit) {
    res.status(404);
    throw new Error("Visit not found");
  }

  const isRenderingProvider =
    visit.rendering_provider_id &&
    visit.rendering_provider_id.toString() === req.user._id.toString();
  const isAdmin = req.user.app_role === "admin";

  if (!isRenderingProvider && !isAdmin) {
    res.status(403);
    throw new Error(
      "Only the rendering provider or an administrator can sign off on this encounter.",
    );
  }

  visit.status = "signed-off";
  visit.updated_by = req.user._id;
  visit._changedBy = req.user._id;
  await visit.save();

  res.json(visit);
});

// ─── REOPEN VISIT ─────────────────────────────────────────────────────────────
// @desc    Reopen a signed-off visit (unlocks for editing)
// @route   PUT /api/v1/visits/:id/reopen
// @access  Admin, Veterinarian, Vet Tech
const reopenVisit = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id);

  if (!visit) {
    res.status(404);
    throw new Error("Visit not found");
  }

  visit.status = "in-progress";
  visit.updated_by = req.user._id;
  visit._changedBy = req.user._id;
  await visit.save();

  res.json(visit);
});

// ─── LIST VISITS BY PATIENT ───────────────────────────────────────────────────
// @desc    Get all visits for a specific patient
// @route   GET /api/v1/visits/patient/:patientId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVisitsByPatient = asyncHandler(async (req, res) => {
  const visits = await Visit.find({ patient_id: req.params.patientId }).sort({
    visit_date: -1,
  });
  res.json(visits);
});

export {
  createVisit,
  getVisits,
  getVisitById,
  updateVisit,
  signOffVisit,
  reopenVisit,
  getVisitsByPatient,
  getVisitSummaryPDF,
};

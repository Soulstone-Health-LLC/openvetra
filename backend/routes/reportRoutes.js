import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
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
} from "../controllers/reportControllers.js";

const router = express.Router();

const clinical = ["admin", "veterinarian"];
const clinicalAndTech = ["admin", "veterinarian", "vet tech"];
const managersOnly = ["admin"];

// ── GET /api/v1/reports/audit-log ────────────────────────────────────────────
router.get("/audit-log", protect, requireRole("admin"), getAuditLog);

// ── GET /api/v1/reports/appointments ─────────────────────────────────────────
router.get(
  "/appointments",
  protect,
  requireRole(...clinical),
  getAppointmentsReport,
);

// ── GET /api/v1/reports/vaccinations-due ──────────────────────────────────────
router.get(
  "/vaccinations-due",
  protect,
  requireRole(...clinicalAndTech),
  getVaccinationsDue,
);
// ── GET /api/v1/reports/prescriptions-due ───────────────────────────────────
router.get(
  "/prescriptions-due",
  protect,
  requireRole(...clinicalAndTech),
  getPrescriptionsDue,
);

// ── GET /api/v1/reports/patient-activity ──────────────────────────────────────
router.get(
  "/patient-activity",
  protect,
  requireRole(...clinical),
  getPatientActivity,
);

// ── GET /api/v1/reports/services-rendered ─────────────────────────────────────
router.get(
  "/services-rendered",
  protect,
  requireRole(...managersOnly),
  getServicesRendered,
);
// ── GET /api/v1/reports/vaccinations-rendered ─────────────────────────────────
router.get(
  "/vaccinations-rendered",
  protect,
  requireRole(...managersOnly),
  getVaccinationsRendered,
);
// ── GET /api/v1/reports/prescriptions-rendered ────────────────────────────────
router.get(
  "/prescriptions-rendered",
  protect,
  requireRole(...managersOnly),
  getPrescriptionsRendered,
);
// ── GET /api/v1/reports/lab-orders-rendered ───────────────────────────────────
router.get(
  "/lab-orders-rendered",
  protect,
  requireRole(...managersOnly),
  getLabOrdersRendered,
);

// ── GET /api/v1/reports/revenue-summary ───────────────────────────────────────
router.get(
  "/revenue-summary",
  protect,
  requireRole(...managersOnly),
  getRevenueSummary,
);

// ── GET /api/v1/reports/top-diagnoses ─────────────────────────────────────────
router.get(
  "/top-diagnoses",
  protect,
  requireRole(...clinical),
  getTopDiagnoses,
);
// ── GET /api/v1/reports/unposted-charges ─────────────────────────────────────
router.get(
  "/unposted-charges",
  protect,
  requireRole(...managersOnly),
  getUnpostedChargesReport,
);
// ── GET /api/v1/reports/outstanding-charges ───────────────────────────────────
router.get(
  "/outstanding-charges",
  protect,
  requireRole(...managersOnly),
  getOutstandingChargesReport,
);
// ── GET /api/v1/reports/payments ───────────────────────────────────────────────
router.get(
  "/payments",
  protect,
  requireRole(...managersOnly),
  getPaymentsReport,
);
export default router;

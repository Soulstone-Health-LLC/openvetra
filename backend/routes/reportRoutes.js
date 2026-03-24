import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  getAuditLog,
  getAppointmentsReport,
  getVaccinationsDue,
  getPatientActivity,
  getServicesRendered,
  getRevenueSummary,
  getTopDiagnoses,
} from "../controllers/reportControllers.js";

const router = express.Router();

const clinical = ["admin", "super user", "veterinarian"];
const clinicalAndTech = ["admin", "super user", "veterinarian", "vet tech"];
const managersOnly = ["admin", "super user"];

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

export default router;

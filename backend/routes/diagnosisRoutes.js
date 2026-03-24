import express from "express";
import {
  createDiagnosis,
  getDiagnoses,
  getDiagnosisById,
  updateDiagnosis,
  getDiagnosesByPatient,
} from "../controllers/diagnosisControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const diagnosingStaff = ["admin", "super user", "veterinarian"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...diagnosingStaff),
  getDiagnosesByPatient,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...diagnosingStaff), createDiagnosis)
  .get(protect, requireRole(...diagnosingStaff), getDiagnoses);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...diagnosingStaff), getDiagnosisById)
  .put(protect, requireRole(...diagnosingStaff), updateDiagnosis);

export default router;

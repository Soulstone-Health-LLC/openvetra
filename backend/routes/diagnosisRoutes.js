import express from "express";
import {
  createDiagnosis,
  getDiagnoses,
  getDiagnosisById,
  updateDiagnosis,
  getDiagnosesByPatient,
  getDiagnosesByVisit,
} from "../controllers/diagnosisControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const diagnosingStaff = ["admin", "veterinarian"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...diagnosingStaff),
  getDiagnosesByPatient,
);

router.get(
  "/visit/:visitId",
  protect,
  requireRole(...diagnosingStaff),
  getDiagnosesByVisit,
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

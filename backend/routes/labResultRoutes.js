import express from "express";
import {
  createLabResult,
  getLabResults,
  getLabResultById,
  updateLabResult,
  getLabResultsByPatient,
  getLabResultsByVisit,
} from "../controllers/labResultControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const labStaff = ["admin", "veterinarian", "vet tech"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...labStaff),
  getLabResultsByPatient,
);

router.get(
  "/visit/:visitId",
  protect,
  requireRole(...labStaff),
  getLabResultsByVisit,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...labStaff), createLabResult)
  .get(protect, requireRole(...labStaff), getLabResults);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...labStaff), getLabResultById)
  .put(protect, requireRole(...labStaff), updateLabResult);

export default router;

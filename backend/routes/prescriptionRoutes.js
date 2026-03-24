import express from "express";
import {
  createPrescription,
  getPrescriptions,
  getPrescriptionById,
  updatePrescription,
  updatePrescriptionStatus,
  getPrescriptionsByPatient,
} from "../controllers/prescriptionControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const prescribingStaff = ["admin", "super user", "veterinarian"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...prescribingStaff),
  getPrescriptionsByPatient,
);

router.put(
  "/:id/status",
  protect,
  requireRole(...prescribingStaff),
  updatePrescriptionStatus,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...prescribingStaff), createPrescription)
  .get(protect, requireRole(...prescribingStaff), getPrescriptions);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...prescribingStaff), getPrescriptionById)
  .put(protect, requireRole(...prescribingStaff), updatePrescription);

export default router;

import express from "express";
import {
  createPrescription,
  getPrescriptions,
  getPrescriptionById,
  updatePrescription,
  updatePrescriptionStatus,
  deletePrescription,
  getPrescriptionsByPatient,
  getPrescriptionsByVisit,
  postPrescription,
  unpostPrescription,
} from "../controllers/prescriptionControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const prescribingStaff = ["admin", "veterinarian"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...prescribingStaff),
  getPrescriptionsByPatient,
);

router.get(
  "/visit/:visitId",
  protect,
  requireRole(...prescribingStaff),
  getPrescriptionsByVisit,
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
  .put(protect, requireRole(...prescribingStaff), updatePrescription)
  .delete(protect, requireRole("admin"), deletePrescription);
// ─── POST / UNPOST ──────────────────────────────────────────────────────────────────
router.put(
  "/:id/post",
  protect,
  requireRole(...prescribingStaff),
  postPrescription,
);
router.put("/:id/unpost", protect, requireRole("admin"), unpostPrescription);
export default router;

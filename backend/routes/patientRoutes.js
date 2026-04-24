import express from "express";
import {
  createPatient,
  getPatients,
  getPatientById,
  updatePatient,
  markDeceased,
  getTimeline,
  getPatientsByClient,
  uploadPatientPhoto,
  clearPatientPhoto,
} from "../controllers/patientControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  uploadAvatar,
  resizePatientPhoto,
} from "../middleware/uploadMiddleware.js";

const router = express.Router();

const clinicalStaff = ["admin", "veterinarian", "vet tech"];
const allStaff = [...clinicalStaff, "office staff"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/client/:clientId",
  protect,
  requireRole(...allStaff),
  getPatientsByClient,
);
router.post(
  "/:id/photo",
  protect,
  requireRole(...allStaff),
  uploadAvatar,
  resizePatientPhoto,
  uploadPatientPhoto,
);

router.delete(
  "/:id/photo",
  protect,
  requireRole(...allStaff),
  clearPatientPhoto,
);
router.put(
  "/:id/deceased",
  protect,
  requireRole("admin", "veterinarian"),
  markDeceased,
);

router.get(
  "/:id/timeline",
  protect,
  requireRole(...clinicalStaff),
  getTimeline,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...clinicalStaff), createPatient)
  .get(protect, requireRole(...allStaff), getPatients);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...allStaff), getPatientById)
  .put(protect, requireRole(...clinicalStaff), updatePatient);

export default router;

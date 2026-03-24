import express from "express";
import {
  createPatient,
  getPatients,
  getPatientById,
  updatePatient,
  markDeceased,
  getTimeline,
  getPatientsByClient,
} from "../controllers/patientControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const clinicalStaff = ["admin", "super user", "veterinarian", "vet tech"];
const allStaff = [...clinicalStaff, "receptionist"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/client/:clientId",
  protect,
  requireRole(...allStaff),
  getPatientsByClient,
);

router.put(
  "/:id/deceased",
  protect,
  requireRole("admin", "super user", "veterinarian"),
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

import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  getPortalPatients,
  getPortalPatientById,
  getPortalAppointments,
  getPortalVaccinations,
  getPortalVisits,
  getPortalPrescriptions,
} from "../controllers/portalControllers.js";

const router = express.Router();

// All portal routes require an authenticated pet owner
router.use(protect, requireRole("pet_owner"));

// ─── NAMED SUB-ROUTES — must come before /:id ─────────────────────────────────
router.get("/patients/:id/appointments", getPortalAppointments);
router.get("/patients/:id/vaccinations", getPortalVaccinations);
router.get("/patients/:id/visits", getPortalVisits);
router.get("/patients/:id/prescriptions", getPortalPrescriptions);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router.get("/patients/:id", getPortalPatientById);
router.get("/patients", getPortalPatients);

export default router;

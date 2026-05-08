import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  getPortalClientProfile,
  updatePortalClientProfile,
  getPortalPatients,
  getPortalPatientById,
  getPortalAppointments,
  getPortalVaccinations,
  getPortalVisits,
  getPortalPrescriptions,
  getPortalLabOrders,
  getPortalServiceItems,
  getPortalDiagnoses,
  getPortalVisitSummaryPDF,
  getPortalStatement,
} from "../controllers/portalControllers.js";

const router = express.Router();

// All portal routes require an authenticated pet owner
router.use(protect, requireRole("pet_owner"));
router.get("/client", getPortalClientProfile);
router.patch("/client", updatePortalClientProfile);
// ─── NAMED SUB-ROUTES — must come before /:id ─────────────────────────────────
router.get("/patients/:id/appointments", getPortalAppointments);
router.get("/patients/:id/vaccinations", getPortalVaccinations);
router.get("/patients/:id/visits", getPortalVisits);
router.get(
  "/patients/:patientId/visits/:visitId/pdf",
  getPortalVisitSummaryPDF,
);
router.get("/patients/:id/prescriptions", getPortalPrescriptions);
router.get("/patients/:id/lab-orders", getPortalLabOrders);
router.get("/patients/:id/services", getPortalServiceItems);
router.get("/patients/:id/diagnoses", getPortalDiagnoses);

// ─── BILLING STATEMENT ────────────────────────────────────────────────────────
router.get("/statement", getPortalStatement);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router.get("/patients/:id", getPortalPatientById);
router.get("/patients", getPortalPatients);

export default router;

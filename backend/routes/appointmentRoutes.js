import express from "express";
import {
  createAppointment,
  getAppointments,
  getAppointmentById,
  updateAppointment,
  updateAppointmentStatus,
  deleteAppointment,
  getAppointmentsByPatient,
} from "../controllers/appointmentControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const schedulingStaff = ["admin", "veterinarian", "office staff"];
const viewingStaff = ["admin", "veterinarian", "vet tech", "office staff"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get("/patient/:patientId", protect, getAppointmentsByPatient);

router.put(
  "/:id/status",
  protect,
  requireRole(...schedulingStaff),
  updateAppointmentStatus,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...schedulingStaff), createAppointment)
  .get(protect, requireRole(...viewingStaff), getAppointments);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...viewingStaff), getAppointmentById)
  .put(protect, requireRole(...schedulingStaff), updateAppointment)
  .delete(protect, requireRole("admin"), deleteAppointment);

export default router;

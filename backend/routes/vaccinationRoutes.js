import express from "express";
import {
  createVaccination,
  getVaccinations,
  getVaccinationById,
  updateVaccination,
  deleteVaccination,
  getVaccinationsByPatient,
} from "../controllers/vaccinationControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const clinicalStaff = ["admin", "super user", "veterinarian", "vet tech"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...clinicalStaff),
  getVaccinationsByPatient,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...clinicalStaff), createVaccination)
  .get(protect, requireRole(...clinicalStaff), getVaccinations);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...clinicalStaff), getVaccinationById)
  .put(protect, requireRole(...clinicalStaff), updateVaccination)
  .delete(protect, requireRole("admin", "super user"), deleteVaccination);

export default router;

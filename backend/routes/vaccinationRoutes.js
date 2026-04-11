import express from "express";
import {
  createVaccination,
  getVaccinations,
  getVaccinationById,
  updateVaccination,
  deleteVaccination,
  getVaccinationsByPatient,
  getVaccinationsByVisit,
  getDueDashboard,
  postVaccination,
  unpostVaccination,
} from "../controllers/vaccinationControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const clinicalStaff = ["admin", "veterinarian", "vet tech"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/dashboard",
  protect,
  requireRole(...clinicalStaff),
  getDueDashboard,
);

router.get(
  "/patient/:patientId",
  protect,
  requireRole(...clinicalStaff),
  getVaccinationsByPatient,
);

router.get(
  "/visit/:visitId",
  protect,
  requireRole(...clinicalStaff),
  getVaccinationsByVisit,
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
  .delete(protect, requireRole("admin"), deleteVaccination);
// ─── POST / UNPOST ──────────────────────────────────────────────────────────────────
router.put("/:id/post", protect, requireRole(...clinicalStaff), postVaccination);
router.put("/:id/unpost", protect, requireRole("admin"), unpostVaccination);
export default router;

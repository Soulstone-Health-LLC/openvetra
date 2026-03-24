import express from "express";
import {
  createVisit,
  getVisits,
  getVisitById,
  updateVisit,
  completeVisit,
  getVisitsByPatient,
} from "../controllers/visitControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const clinicalStaff = ["admin", "super user", "veterinarian", "vet tech"];
const clinicalLead = ["admin", "super user", "veterinarian"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...clinicalStaff),
  getVisitsByPatient,
);

router.put(
  "/:id/complete",
  protect,
  requireRole(...clinicalLead),
  completeVisit,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...clinicalStaff), createVisit)
  .get(protect, requireRole(...clinicalStaff), getVisits);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...clinicalStaff), getVisitById)
  .put(protect, requireRole(...clinicalStaff), updateVisit);

export default router;

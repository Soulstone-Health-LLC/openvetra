import express from "express";
import {
  createVisit,
  getVisits,
  getVisitById,
  updateVisit,
  signOffVisit,
  reopenVisit,
  getVisitsByPatient,
  getVisitSummaryPDF,
} from "../controllers/visitControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const clinicalStaff = ["admin", "veterinarian", "vet tech"];
const clinicalLead = ["admin", "veterinarian"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...clinicalStaff),
  getVisitsByPatient,
);

router.get(
  "/:id/pdf",
  protect,
  requireRole(...clinicalStaff),
  getVisitSummaryPDF,
);

router.put(
  "/:id/sign-off",
  protect,
  requireRole(...clinicalLead),
  signOffVisit,
);

router.put("/:id/reopen", protect, requireRole(...clinicalStaff), reopenVisit);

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

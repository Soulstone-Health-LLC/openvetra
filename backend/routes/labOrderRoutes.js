import express from "express";
import {
  createLabOrder,
  getLabOrders,
  getLabOrderById,
  updateLabOrder,
  deleteLabOrder,
  getLabOrdersByPatient,
  getLabOrdersByVisit,
  postLabOrder,
  unpostLabOrder,
} from "../controllers/labOrderControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const labStaff = ["admin", "veterinarian", "vet tech"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...labStaff),
  getLabOrdersByPatient,
);

router.get(
  "/visit/:visitId",
  protect,
  requireRole(...labStaff),
  getLabOrdersByVisit,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...labStaff), createLabOrder)
  .get(protect, requireRole(...labStaff), getLabOrders);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...labStaff), getLabOrderById)
  .put(protect, requireRole(...labStaff), updateLabOrder)
  .delete(protect, requireRole("admin"), deleteLabOrder);
// ─── POST / UNPOST ──────────────────────────────────────────────────────────────────
router.put("/:id/post", protect, requireRole(...labStaff), postLabOrder);
router.put("/:id/unpost", protect, requireRole("admin"), unpostLabOrder);
export default router;

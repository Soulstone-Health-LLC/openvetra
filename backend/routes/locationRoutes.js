import express from "express";
import {
  createLocation,
  getLocations,
  getLocationById,
  updateLocation,
  activateLocation,
  deactivateLocation,
} from "../controllers/locationControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

// ─── ADMIN ROUTES — activate/deactivate before /:id to avoid route shadowing ──
router.put("/:id/activate", protect, requireRole("admin"), activateLocation);
router.put(
  "/:id/deactivate",
  protect,
  requireRole("admin"),
  deactivateLocation,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole("admin"), createLocation)
  .get(protect, getLocations);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, getLocationById)
  .put(protect, requireRole("admin"), updateLocation);

export default router;

import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import { uploadLogo } from "../middleware/uploadMiddleware.js";
import {
  getPracticeSettings,
  updatePracticeSettings,
  updateLogo,
  clearLogo,
  getPublicBranding,
} from "../controllers/practiceSettingsControllers.js";

const router = express.Router();

const adminOnly = requireRole("admin");

// GET /public must come before all protected routes (no auth required)
router.get("/public", getPublicBranding);

// POST /logo must be registered before PUT/GET on "/" to avoid route shadowing
router.post("/logo", protect, adminOnly, uploadLogo, updateLogo);
router.delete("/logo", protect, adminOnly, clearLogo);

router
  .route("/")
  .get(protect, getPracticeSettings)
  .put(protect, adminOnly, updatePracticeSettings);

export default router;

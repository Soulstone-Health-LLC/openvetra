import express from "express";
import {
  createPerson,
  getOwnProfile,
  updateOwnProfile,
  getPersonByUserId,
  getPersons,
  getPersonById,
  updatePersonById,
} from "../controllers/personControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

// ─── SPECIFIC NAMED ROUTES — must be before /:id to avoid shadowing ───────────
router.get("/profile", protect, getOwnProfile);
router.put("/profile", protect, updateOwnProfile);
router.get("/user/:userId", protect, getPersonByUserId);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, createPerson)
  .get(protect, requireRole("admin", "super user"), getPersons);

// ─── ADMIN / SUPER USER ROUTES ────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole("admin", "super user"), getPersonById)
  .put(protect, requireRole("admin"), updatePersonById);

export default router;

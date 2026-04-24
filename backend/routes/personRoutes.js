import express from "express";
import {
  createPerson,
  getOwnProfile,
  updateOwnProfile,
  uploadPersonAvatar,
  clearPersonAvatar,
  getPersonByUserId,
  getPersons,
  getPersonById,
  updatePersonById,
  adminCreatePerson,
} from "../controllers/personControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import { uploadAvatar, resizeAvatar } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// ─── SPECIFIC NAMED ROUTES — must be before /:id to avoid shadowing ───────────
router.get("/profile", protect, getOwnProfile);
router.put("/profile", protect, updateOwnProfile);
router.post(
  "/profile/avatar",
  protect,
  uploadAvatar,
  resizeAvatar,
  uploadPersonAvatar,
);
router.delete("/profile/avatar", protect, clearPersonAvatar);
router.get("/user/:userId", protect, getPersonByUserId);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, createPerson)
  .get(protect, requireRole("admin", "staff"), getPersons);

// ─── ADMIN / SUPER USER ROUTES ────────────────────────────────────────────────
router.post(
  "/for-user/:userId",
  protect,
  requireRole("admin"),
  adminCreatePerson,
);

router
  .route("/:id")
  .get(protect, requireRole("admin", "staff"), getPersonById)
  .put(protect, requireRole("admin"), updatePersonById);

export default router;

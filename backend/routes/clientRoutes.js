import express from "express";
import {
  createClient,
  getClients,
  getClientById,
  updateClient,
  activateClient,
  deactivateClient,
  invitePortal,
} from "../controllers/clientControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.put("/:id/activate", protect, requireRole("admin"), activateClient);
router.put("/:id/deactivate", protect, requireRole("admin"), deactivateClient);
router.post(
  "/:id/invite-portal",
  protect,
  requireRole("admin", "super user"),
  invitePortal,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(
    protect,
    requireRole("admin", "super user", "receptionist"),
    createClient,
  )
  .get(
    protect,
    requireRole(
      "admin",
      "super user",
      "veterinarian",
      "vet tech",
      "receptionist",
    ),
    getClients,
  );

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(
    protect,
    requireRole(
      "admin",
      "super user",
      "veterinarian",
      "vet tech",
      "receptionist",
    ),
    getClientById,
  )
  .put(
    protect,
    requireRole("admin", "super user", "receptionist"),
    updateClient,
  );

export default router;

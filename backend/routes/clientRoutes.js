import express from "express";
import {
  createClient,
  getClients,
  getClientById,
  updateClient,
  activateClient,
  deactivateClient,
  invitePortal,
  createPortalAccount,
  revokePortalAccount,
} from "../controllers/clientControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.put("/:id/activate", protect, requireRole("admin"), activateClient);
router.put("/:id/deactivate", protect, requireRole("admin"), deactivateClient);
router.post("/:id/invite-portal", protect, requireRole("admin"), invitePortal);
router.post(
  "/:id/create-portal-account",
  protect,
  requireRole("admin", "office staff"),
  createPortalAccount,
);
router.delete(
  "/:id/portal-account",
  protect,
  requireRole("admin"),
  revokePortalAccount,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole("admin", "office staff"), createClient)
  .get(
    protect,
    requireRole("admin", "veterinarian", "vet tech", "office staff"),
    getClients,
  );

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(
    protect,
    requireRole("admin", "veterinarian", "vet tech", "office staff"),
    getClientById,
  )
  .put(protect, requireRole("admin", "office staff"), updateClient);

export default router;

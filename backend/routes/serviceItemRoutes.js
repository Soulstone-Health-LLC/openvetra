import express from "express";
import {
  createServiceItem,
  getServiceItems,
  getServiceItemById,
  updateServiceItem,
  deleteServiceItem,
  getServiceItemsByClient,
  getServiceItemsByPatient,
  getServiceItemsByVisit,
  postServiceItem,
  unpostServiceItem,
} from "../controllers/serviceItemControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const clinicalStaff = ["admin", "veterinarian", "vet tech"];
const billingStaff = ["admin", "veterinarian", "vet tech", "office staff"];
const managers = ["admin"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/client/:clientId",
  protect,
  requireRole(...clinicalStaff),
  getServiceItemsByClient,
);

router.get(
  "/patient/:patientId",
  protect,
  requireRole(...clinicalStaff),
  getServiceItemsByPatient,
);

router.get(
  "/visit/:visitId",
  protect,
  requireRole(...clinicalStaff),
  getServiceItemsByVisit,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...clinicalStaff), createServiceItem)
  .get(protect, requireRole(...clinicalStaff), getServiceItems);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...clinicalStaff), getServiceItemById)
  .put(protect, requireRole(...clinicalStaff), updateServiceItem)
  .delete(protect, requireRole(...managers), deleteServiceItem);
// ─── POST / UNPOST ──────────────────────────────────────────────────────────────────
router.put("/:id/post", protect, requireRole(...billingStaff), postServiceItem);
router.put("/:id/unpost", protect, requireRole("admin"), unpostServiceItem);
export default router;

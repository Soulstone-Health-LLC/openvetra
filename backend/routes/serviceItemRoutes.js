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
} from "../controllers/serviceItemControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const serviceStaff = ["admin", "super user", "veterinarian", "vet tech"];
const managers = ["admin", "super user"];

// ─── NAMED SUB-ROUTES — before /:id to avoid route shadowing ─────────────────
router.get(
  "/client/:clientId",
  protect,
  requireRole(...serviceStaff),
  getServiceItemsByClient,
);

router.get(
  "/patient/:patientId",
  protect,
  requireRole(...serviceStaff),
  getServiceItemsByPatient,
);

router.get(
  "/visit/:visitId",
  protect,
  requireRole(...serviceStaff),
  getServiceItemsByVisit,
);

// ─── COLLECTION ROUTES ────────────────────────────────────────────────────────
router
  .route("/")
  .post(protect, requireRole(...serviceStaff), createServiceItem)
  .get(protect, requireRole(...serviceStaff), getServiceItems);

// ─── RESOURCE ROUTES ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, requireRole(...serviceStaff), getServiceItemById)
  .put(protect, requireRole(...serviceStaff), updateServiceItem)
  .delete(protect, requireRole(...managers), deleteServiceItem);

export default router;

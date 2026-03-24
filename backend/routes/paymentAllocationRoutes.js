import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  createAllocation,
  getAllocationsByPayment,
  getAllocationsByServiceItem,
  getAllocationsByClient,
  getAllocationById,
  deleteAllocation,
} from "../controllers/paymentAllocationControllers.js";

const router = express.Router();

// Roles
const billingStaff = requireRole("admin", "super user", "receptionist");
const managers = requireRole("admin", "super user");

// ── Named sub-routes must come before /:id ──────────────────────────────────
router
  .route("/payment/:paymentId")
  .get(protect, billingStaff, getAllocationsByPayment);

router
  .route("/service-item/:serviceItemId")
  .get(protect, billingStaff, getAllocationsByServiceItem);

router
  .route("/client/:clientId")
  .get(protect, billingStaff, getAllocationsByClient);

// ── Collection ───────────────────────────────────────────────────────────────
router.route("/").post(protect, billingStaff, createAllocation);

// ── Single resource ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, billingStaff, getAllocationById)
  .delete(protect, managers, deleteAllocation);

export default router;

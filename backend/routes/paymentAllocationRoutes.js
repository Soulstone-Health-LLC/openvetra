import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  createAllocation,
  getAllocationsByPayment,
  getAllocationsByCharge,
  getAllocationsByClient,
  getAllocationById,
  deleteAllocation,
  autoAllocate,
  autoAllocateByPayment,
} from "../controllers/paymentAllocationControllers.js";

const router = express.Router();

// Roles
const billingStaff = requireRole(
  "admin",
  "veterinarian",
  "vet tech",
  "office staff",
);
const managers = requireRole("admin");

// ── Named sub-routes must come before /:id ──────────────────────────────────────
router
  .route("/payment/:paymentId")
  .get(protect, billingStaff, getAllocationsByPayment);

router
  .route("/charge/:chargeId")
  .get(protect, billingStaff, getAllocationsByCharge);

router
  .route("/client/:clientId")
  .get(protect, billingStaff, getAllocationsByClient);

// ── Collection ───────────────────────────────────────────────────────────────
router.route("/").post(protect, billingStaff, createAllocation);
// Named actions must come before /:id
router.route("/auto").post(protect, billingStaff, autoAllocate);
router
  .route("/auto-by-payment")
  .post(protect, billingStaff, autoAllocateByPayment);
// ── Single resource ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, billingStaff, getAllocationById)
  .delete(protect, managers, deleteAllocation);

export default router;

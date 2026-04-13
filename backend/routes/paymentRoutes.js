import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  createPayment,
  getPayments,
  getPaymentById,
  updatePayment,
  deletePayment,
  voidPayment,
  getPaymentsByClient,
  getUnallocatedPayments,
} from "../controllers/paymentControllers.js";

const router = express.Router();

// Roles
const billingStaff = requireRole(
  "admin",
  "veterinarian",
  "vet tech",
  "office staff",
);
const managers = requireRole("admin");

// ── Named sub-routes must come before /:id ──────────────────────────────────
router.route("/:id/void").put(protect, managers, voidPayment);

router
  .route("/client/:clientId")
  .get(protect, billingStaff, getPaymentsByClient);

router.route("/unallocated").get(protect, billingStaff, getUnallocatedPayments);

// ── Collection ───────────────────────────────────────────────────────────────
router
  .route("/")
  .get(protect, billingStaff, getPayments)
  .post(protect, billingStaff, createPayment);

// ── Single resource ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, billingStaff, getPaymentById)
  .put(protect, managers, updatePayment)
  .delete(protect, managers, deletePayment);

export default router;

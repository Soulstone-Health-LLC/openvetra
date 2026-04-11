import express from "express";
import {
  getClientStatement,
  getClientStatementPDF,
  getPatientStatement,
  getPatientStatementPDF,
  getDashboard,
  getBalances,
  getLedgerSummary,
} from "../controllers/invoiceControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const billingStaff = ["admin", "veterinarian", "vet tech", "office staff"];

// ─── DASHBOARD / BALANCES ──────────────────────────────────────────────────────
router.get("/dashboard", protect, requireRole(...billingStaff), getDashboard);
router.get("/balances", protect, requireRole(...billingStaff), getBalances);
router.get(
  "/ledger-summary",
  protect,
  requireRole(...billingStaff),
  getLedgerSummary,
);

// ─── NAMED PDF SUB-ROUTES — must come before the non-PDF routes ───────────────
router.get(
  "/client/:clientId/pdf",
  protect,
  requireRole(...billingStaff),
  getClientStatementPDF,
);
router.get(
  "/patient/:patientId/pdf",
  protect,
  requireRole(...billingStaff),
  getPatientStatementPDF,
);

// ─── JSON STATEMENT ROUTES ────────────────────────────────────────────────────
router.get(
  "/client/:clientId",
  protect,
  requireRole(...billingStaff),
  getClientStatement,
);
router.get(
  "/patient/:patientId",
  protect,
  requireRole(...billingStaff),
  getPatientStatement,
);

export default router;

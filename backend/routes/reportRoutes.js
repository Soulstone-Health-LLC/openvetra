import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import { getAuditLog } from "../controllers/reportControllers.js";

const router = express.Router();

// ── GET /api/v1/reports/audit-log ────────────────────────────────────────────
router.get("/audit-log", protect, requireRole("admin"), getAuditLog);

export default router;

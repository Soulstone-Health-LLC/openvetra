import express from "express";
import { getDashboardStats } from "../controllers/dashboardControllers.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const allStaff = ["admin", "veterinarian", "vet tech", "office staff"];

router.get("/stats", protect, requireRole(...allStaff), getDashboardStats);

export default router;

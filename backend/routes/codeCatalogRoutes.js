import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  createCodeCatalog,
  getCodeCatalogEntries,
  getCodeCatalogById,
  updateCodeCatalog,
  activateCodeCatalog,
  deactivateCodeCatalog,
  deleteCodeCatalog,
} from "../controllers/codeCatalogControllers.js";

const router = express.Router();

// Roles
const adminOnly = requireRole("admin");
const catalogReaders = requireRole(
  "admin",
  "veterinarian",
  "vet tech",
  "office staff",
);

// ── Named sub-routes must come before /:id ──────────────────────────────────
router.route("/:id/activate").put(protect, adminOnly, activateCodeCatalog);

router.route("/:id/deactivate").put(protect, adminOnly, deactivateCodeCatalog);

// ── Collection ───────────────────────────────────────────────────────────────
router
  .route("/")
  .get(protect, catalogReaders, getCodeCatalogEntries)
  .post(protect, adminOnly, createCodeCatalog);

// ── Single resource ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, catalogReaders, getCodeCatalogById)
  .put(protect, adminOnly, updateCodeCatalog)
  .delete(protect, adminOnly, deleteCodeCatalog);

export default router;

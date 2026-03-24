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
const catalogManagers = requireRole("admin", "super user");
const adminOnly = requireRole("admin");
const catalogReaders = requireRole(
  "admin",
  "super user",
  "veterinarian",
  "vet tech",
  "receptionist",
);

// ── Named sub-routes must come before /:id ──────────────────────────────────
router.route("/:id/activate").put(protect, adminOnly, activateCodeCatalog);

router.route("/:id/deactivate").put(protect, adminOnly, deactivateCodeCatalog);

// ── Collection ───────────────────────────────────────────────────────────────
router
  .route("/")
  .get(protect, catalogReaders, getCodeCatalogEntries)
  .post(protect, catalogManagers, createCodeCatalog);

// ── Single resource ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, catalogReaders, getCodeCatalogById)
  .put(protect, catalogManagers, updateCodeCatalog)
  .delete(protect, adminOnly, deleteCodeCatalog);

export default router;

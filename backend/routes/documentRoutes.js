import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/requireRole.js";
import { uploadDocument } from "../middleware/uploadMiddleware.js";
import {
  createDocument,
  getDocuments,
  getDocumentById,
  updateDocument,
  deleteDocument,
  getDocumentsByPatient,
  getDocumentsByClient,
} from "../controllers/documentControllers.js";

const router = express.Router();

// Roles
const clinicalStaff = requireRole(
  "admin",
  "super user",
  "veterinarian",
  "vet tech",
  "receptionist",
);
const clinicalReaders = requireRole(
  "admin",
  "super user",
  "veterinarian",
  "vet tech",
);
const managers = requireRole("admin", "super user");

// ── Named sub-routes must come before /:id ──────────────────────────────────
router.route("/patient/:patientId").get(protect, getDocumentsByPatient); // Private — any authenticated user

router.route("/client/:clientId").get(protect, getDocumentsByClient); // Private — any authenticated user

// ── Collection ───────────────────────────────────────────────────────────────
router
  .route("/")
  .get(protect, clinicalReaders, getDocuments)
  .post(protect, clinicalStaff, uploadDocument, createDocument);

// ── Single resource ──────────────────────────────────────────────────────────
router
  .route("/:id")
  .get(protect, clinicalStaff, getDocumentById)
  .put(protect, clinicalReaders, updateDocument)
  .delete(protect, managers, deleteDocument);

export default router;

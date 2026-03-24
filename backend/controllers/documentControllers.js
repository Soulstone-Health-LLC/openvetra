import asyncHandler from "express-async-handler";
import Document from "../models/documentModel.js";

// ─── CREATE DOCUMENT ──────────────────────────────────────────────────────────
// @desc    Upload and record a document
// @route   POST /api/v1/documents/
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
//
// Expects multipart/form-data with a "file" field (PDF, JPEG, or PNG ≤ 20 MB).
// Business rule: at least one of patient_id or client_id must be present.
const createDocument = asyncHandler(async (req, res) => {
  const { patient_id, client_id, visit_id, location_id, category, notes } =
    req.body;

  if (!patient_id && !client_id) {
    res.status(400);
    throw new Error("At least one of patient_id or client_id is required");
  }

  if (!req.file) {
    res.status(400);
    throw new Error("A file is required");
  }

  const file_name = req.file.originalname;
  const file_type = req.file.mimetype;
  const file_url = `/uploads/documents/${req.file.filename}`;

  const doc = new Document({
    patient_id,
    client_id,
    visit_id,
    location_id,
    file_name,
    file_type,
    file_url,
    category,
    notes,
    uploaded_by: req.user._id,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  doc._changedBy = req.user._id;
  await doc.save();

  res.status(201).json(doc);
});

// ─── LIST DOCUMENTS ───────────────────────────────────────────────────────────
// @desc    List all documents with optional filters
// @route   GET /api/v1/documents/
// @access  Admin, Super User, Veterinarian, Vet Tech
//
// Query params: category, patient_id, client_id, visit_id
const getDocuments = asyncHandler(async (req, res) => {
  const { category, patient_id, client_id, visit_id } = req.query;

  const filter = {};
  if (category) filter.category = category;
  if (patient_id) filter.patient_id = patient_id;
  if (client_id) filter.client_id = client_id;
  if (visit_id) filter.visit_id = visit_id;

  const docs = await Document.find(filter).sort({ createdAt: -1 });
  res.json(docs);
});

// ─── GET DOCUMENT BY ID ───────────────────────────────────────────────────────
// @desc    Get a single document by ID
// @route   GET /api/v1/documents/:id
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getDocumentById = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);

  if (!doc) {
    res.status(404);
    throw new Error("Document not found");
  }

  res.json(doc);
});

// ─── UPDATE DOCUMENT ──────────────────────────────────────────────────────────
// @desc    Update document metadata
// @route   PUT /api/v1/documents/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const updateDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);

  if (!doc) {
    res.status(404);
    throw new Error("Document not found");
  }

  const { category, notes, file_name } = req.body;
  if (category !== undefined) doc.category = category;
  if (notes !== undefined) doc.notes = notes;
  if (file_name !== undefined) doc.file_name = file_name;

  doc.updated_by = req.user._id;
  doc._changedBy = req.user._id;
  await doc.save();

  res.json(doc);
});

// ─── DELETE DOCUMENT ──────────────────────────────────────────────────────────
// @desc    Delete a document record
// @route   DELETE /api/v1/documents/:id
// @access  Admin, Super User
const deleteDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);

  if (!doc) {
    res.status(404);
    throw new Error("Document not found");
  }

  doc._changedBy = req.user._id;
  await doc.deleteOne();

  res.json({ message: "Document deleted" });
});

// ─── LIST DOCUMENTS BY PATIENT ────────────────────────────────────────────────
// @desc    Get all documents for a specific patient
// @route   GET /api/v1/documents/patient/:patientId
// @access  Private (any authenticated user)
const getDocumentsByPatient = asyncHandler(async (req, res) => {
  const { category } = req.query;
  const filter = { patient_id: req.params.patientId };
  if (category) filter.category = category;

  const docs = await Document.find(filter).sort({ createdAt: -1 });
  res.json(docs);
});

// ─── LIST DOCUMENTS BY CLIENT ─────────────────────────────────────────────────
// @desc    Get all documents for a specific client
// @route   GET /api/v1/documents/client/:clientId
// @access  Private (any authenticated user)
const getDocumentsByClient = asyncHandler(async (req, res) => {
  const { category } = req.query;
  const filter = { client_id: req.params.clientId };
  if (category) filter.category = category;

  const docs = await Document.find(filter).sort({ createdAt: -1 });
  res.json(docs);
});

export {
  createDocument,
  getDocuments,
  getDocumentById,
  updateDocument,
  deleteDocument,
  getDocumentsByPatient,
  getDocumentsByClient,
};

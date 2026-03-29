import asyncHandler from "express-async-handler";
import Diagnosis from "../models/diagnosisModel.js";

// ─── CREATE DIAGNOSIS ─────────────────────────────────────────────────────────
// @desc    Create a new diagnosis
// @route   POST /api/v1/diagnoses/
// @access  Admin, Super User, Veterinarian
const createDiagnosis = asyncHandler(async (req, res) => {
  const {
    patient_id,
    visit_id,
    description,
    code,
    nature,
    status,
    diagnosed_at,
    resolved_at,
    diagnosed_by,
    notes,
  } = req.body;

  const diagnosis = new Diagnosis({
    patient_id,
    visit_id,
    description,
    code,
    nature,
    status,
    diagnosed_at,
    resolved_at,
    diagnosed_by,
    notes,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  diagnosis._changedBy = req.user._id;
  await diagnosis.save();

  res.status(201).json(diagnosis);
});

// ─── LIST ALL DIAGNOSES ───────────────────────────────────────────────────────
// @desc    Get all diagnoses
// @route   GET /api/v1/diagnoses/
// @access  Admin, Super User, Veterinarian
const getDiagnoses = asyncHandler(async (req, res) => {
  const diagnoses = await Diagnosis.find({}).sort({ diagnosed_at: -1 });
  res.json(diagnoses);
});

// ─── GET DIAGNOSIS BY ID ──────────────────────────────────────────────────────
// @desc    Get a single diagnosis by ID
// @route   GET /api/v1/diagnoses/:id
// @access  Admin, Super User, Veterinarian
const getDiagnosisById = asyncHandler(async (req, res) => {
  const diagnosis = await Diagnosis.findById(req.params.id);

  if (!diagnosis) {
    res.status(404);
    throw new Error("Diagnosis not found");
  }

  res.json(diagnosis);
});

// ─── UPDATE DIAGNOSIS ─────────────────────────────────────────────────────────
// @desc    Update a diagnosis
// @route   PUT /api/v1/diagnoses/:id
// @access  Admin, Super User, Veterinarian
const updateDiagnosis = asyncHandler(async (req, res) => {
  const diagnosis = await Diagnosis.findById(req.params.id);

  if (!diagnosis) {
    res.status(404);
    throw new Error("Diagnosis not found");
  }

  const {
    visit_id,
    description,
    code,
    nature,
    status,
    diagnosed_at,
    resolved_at,
    diagnosed_by,
    notes,
  } = req.body;

  if (visit_id !== undefined) diagnosis.visit_id = visit_id || undefined;
  if (description !== undefined) diagnosis.description = description;
  if (code !== undefined) diagnosis.code = code || undefined;
  if (nature !== undefined) diagnosis.nature = nature || undefined;
  if (diagnosed_at !== undefined) diagnosis.diagnosed_at = diagnosed_at;
  if (diagnosed_by !== undefined)
    diagnosis.diagnosed_by = diagnosed_by || undefined;
  if (notes !== undefined) diagnosis.notes = notes || undefined;

  // Status change — manage resolved_at automatically
  if (status !== undefined) {
    diagnosis.status = status;
    if (status === "resolved" && !diagnosis.resolved_at) {
      diagnosis.resolved_at = new Date();
    } else if (status !== "resolved") {
      diagnosis.resolved_at = undefined;
    }
  }

  // Allow explicit resolved_at override after status logic
  if (resolved_at !== undefined) {
    diagnosis.resolved_at = resolved_at || undefined;
  }

  diagnosis.updated_by = req.user._id;
  diagnosis._changedBy = req.user._id;
  await diagnosis.save();

  res.json(diagnosis);
});

// ─── LIST DIAGNOSES BY PATIENT ────────────────────────────────────────────────
// @desc    Get all diagnoses for a specific patient
// @route   GET /api/v1/diagnoses/patient/:patientId
// @access  Admin, Super User, Veterinarian
const getDiagnosesByPatient = asyncHandler(async (req, res) => {
  const diagnoses = await Diagnosis.find({
    patient_id: req.params.patientId,
  }).sort({ diagnosed_at: -1 });
  res.json(diagnoses);
});

// ─── LIST DIAGNOSES BY VISIT ──────────────────────────────────────────────────
// @desc    Get all diagnoses for a specific visit
// @route   GET /api/v1/diagnoses/visit/:visitId
// @access  Admin, Super User, Veterinarian
const getDiagnosesByVisit = asyncHandler(async (req, res) => {
  const diagnoses = await Diagnosis.find({
    visit_id: req.params.visitId,
  }).sort({ createdAt: -1 });
  res.json(diagnoses);
});

export {
  createDiagnosis,
  getDiagnoses,
  getDiagnosisById,
  updateDiagnosis,
  getDiagnosesByPatient,
  getDiagnosesByVisit,
};

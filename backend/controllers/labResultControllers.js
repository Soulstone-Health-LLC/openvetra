import asyncHandler from "express-async-handler";
import LabResult from "../models/labResultModel.js";

// ─── CREATE LAB RESULT ────────────────────────────────────────────────────────
// @desc    Create a new lab result
// @route   POST /api/v1/lab-results/
// @access  Admin, Super User, Veterinarian, Vet Tech
const createLabResult = asyncHandler(async (req, res) => {
  const {
    patient_id,
    visit_id,
    location_id,
    test_name,
    result_value,
    unit,
    reference_range,
    status,
    collected_at,
    resulted_at,
    notes,
  } = req.body;

  const labResult = new LabResult({
    patient_id,
    visit_id,
    location_id,
    test_name,
    result_value,
    unit,
    reference_range,
    status,
    collected_at,
    resulted_at,
    notes,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  labResult._changedBy = req.user._id;
  await labResult.save();

  res.status(201).json(labResult);
});

// ─── LIST ALL LAB RESULTS ─────────────────────────────────────────────────────
// @desc    Get all lab results
// @route   GET /api/v1/lab-results/
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabResults = asyncHandler(async (req, res) => {
  const labResults = await LabResult.find({}).sort({ resulted_at: -1 });
  res.json(labResults);
});

// ─── GET LAB RESULT BY ID ─────────────────────────────────────────────────────
// @desc    Get a single lab result by ID
// @route   GET /api/v1/lab-results/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabResultById = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id);

  if (!labResult) {
    res.status(404);
    throw new Error("Lab result not found");
  }

  res.json(labResult);
});

// ─── UPDATE LAB RESULT ────────────────────────────────────────────────────────
// @desc    Update a lab result
// @route   PUT /api/v1/lab-results/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const updateLabResult = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id);

  if (!labResult) {
    res.status(404);
    throw new Error("Lab result not found");
  }

  const {
    visit_id,
    location_id,
    test_name,
    result_value,
    unit,
    reference_range,
    status,
    collected_at,
    resulted_at,
    notes,
  } = req.body;

  if (visit_id !== undefined) labResult.visit_id = visit_id || undefined;
  if (location_id !== undefined) labResult.location_id = location_id;
  if (test_name !== undefined) labResult.test_name = test_name;
  if (result_value !== undefined) labResult.result_value = result_value;
  if (unit !== undefined) labResult.unit = unit || undefined;
  if (reference_range !== undefined)
    labResult.reference_range = reference_range || undefined;
  if (status !== undefined) labResult.status = status;
  if (collected_at !== undefined)
    labResult.collected_at = collected_at || undefined;
  if (resulted_at !== undefined)
    labResult.resulted_at = resulted_at || undefined;
  if (notes !== undefined) labResult.notes = notes || undefined;

  labResult.updated_by = req.user._id;
  labResult._changedBy = req.user._id;
  await labResult.save();

  res.json(labResult);
});

// ─── GET LAB RESULTS BY PATIENT ───────────────────────────────────────────────
// @desc    Get all lab results for a patient
// @route   GET /api/v1/lab-results/patient/:patientId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabResultsByPatient = asyncHandler(async (req, res) => {
  const labResults = await LabResult.find({
    patient_id: req.params.patientId,
  }).sort({ resulted_at: -1 });
  res.json(labResults);
});

// ─── LIST LAB RESULTS BY VISIT ────────────────────────────────────────────────
// @desc    Get all lab results for a specific visit
// @route   GET /api/v1/lab-results/visit/:visitId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getLabResultsByVisit = asyncHandler(async (req, res) => {
  const labResults = await LabResult.find({
    visit_id: req.params.visitId,
  }).sort({ createdAt: -1 });
  res.json(labResults);
});

export {
  createLabResult,
  getLabResults,
  getLabResultById,
  updateLabResult,
  getLabResultsByPatient,
  getLabResultsByVisit,
};

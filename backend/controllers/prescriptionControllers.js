import asyncHandler from "express-async-handler";
import Prescription from "../models/prescriptionModel.js";

// ─── CREATE PRESCRIPTION ──────────────────────────────────────────────────────
// @desc    Create a new prescription
// @route   POST /api/v1/prescriptions/
// @access  Admin, Super User, Veterinarian
const createPrescription = asyncHandler(async (req, res) => {
  const {
    patient_id,
    visit_id,
    location_id,
    medication_name,
    dosage,
    frequency,
    route,
    quantity,
    refills,
    start_date,
    end_date,
    prescribed_by,
    notes,
    status,
  } = req.body;

  const prescription = new Prescription({
    patient_id,
    visit_id,
    location_id,
    medication_name,
    dosage,
    frequency,
    route,
    quantity,
    refills,
    start_date,
    end_date,
    prescribed_by,
    notes,
    status,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  prescription._changedBy = req.user._id;
  await prescription.save();

  res.status(201).json(prescription);
});

// ─── LIST ALL PRESCRIPTIONS ───────────────────────────────────────────────────
// @desc    Get all prescriptions
// @route   GET /api/v1/prescriptions/
// @access  Admin, Super User, Veterinarian
const getPrescriptions = asyncHandler(async (req, res) => {
  const prescriptions = await Prescription.find({}).sort({ start_date: -1 });
  res.json(prescriptions);
});

// ─── GET PRESCRIPTION BY ID ───────────────────────────────────────────────────
// @desc    Get a single prescription by ID
// @route   GET /api/v1/prescriptions/:id
// @access  Admin, Super User, Veterinarian
const getPrescriptionById = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);

  if (!prescription) {
    res.status(404);
    throw new Error("Prescription not found");
  }

  res.json(prescription);
});

// ─── UPDATE PRESCRIPTION ──────────────────────────────────────────────────────
// @desc    Update a prescription
// @route   PUT /api/v1/prescriptions/:id
// @access  Admin, Super User, Veterinarian
const updatePrescription = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);

  if (!prescription) {
    res.status(404);
    throw new Error("Prescription not found");
  }

  const {
    visit_id,
    location_id,
    medication_name,
    dosage,
    frequency,
    route,
    quantity,
    refills,
    start_date,
    end_date,
    prescribed_by,
    notes,
  } = req.body;

  if (visit_id !== undefined) prescription.visit_id = visit_id || undefined;
  if (location_id !== undefined) prescription.location_id = location_id;
  if (medication_name !== undefined)
    prescription.medication_name = medication_name;
  if (dosage !== undefined) prescription.dosage = dosage;
  if (frequency !== undefined) prescription.frequency = frequency;
  if (route !== undefined) prescription.route = route || undefined;
  if (quantity !== undefined) prescription.quantity = quantity;
  if (refills !== undefined) prescription.refills = refills ?? 0;
  if (start_date !== undefined) prescription.start_date = start_date;
  if (end_date !== undefined) prescription.end_date = end_date || undefined;
  if (prescribed_by !== undefined)
    prescription.prescribed_by = prescribed_by || undefined;
  if (notes !== undefined) prescription.notes = notes || undefined;

  prescription.updated_by = req.user._id;
  prescription._changedBy = req.user._id;
  await prescription.save();

  res.json(prescription);
});

// ─── UPDATE PRESCRIPTION STATUS ───────────────────────────────────────────────
// @desc    Update prescription status
// @route   PUT /api/v1/prescriptions/:id/status
// @access  Admin, Super User, Veterinarian
const updatePrescriptionStatus = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);

  if (!prescription) {
    res.status(404);
    throw new Error("Prescription not found");
  }

  const { status } = req.body;

  if (!status) {
    res.status(400);
    throw new Error("Status is required");
  }

  prescription.status = status;
  prescription.updated_by = req.user._id;
  prescription._changedBy = req.user._id;
  await prescription.save();

  res.json(prescription);
});

// ─── LIST PRESCRIPTIONS BY PATIENT ───────────────────────────────────────────
// @desc    Get all prescriptions for a specific patient
// @route   GET /api/v1/prescriptions/patient/:patientId
// @access  Admin, Super User, Veterinarian
const getPrescriptionsByPatient = asyncHandler(async (req, res) => {
  const prescriptions = await Prescription.find({
    patient_id: req.params.patientId,
  }).sort({ start_date: -1 });
  res.json(prescriptions);
});

// ─── LIST PRESCRIPTIONS BY VISIT ─────────────────────────────────────────────
// @desc    Get all prescriptions for a specific visit
// @route   GET /api/v1/prescriptions/visit/:visitId
// @access  Admin, Super User, Veterinarian
const getPrescriptionsByVisit = asyncHandler(async (req, res) => {
  const prescriptions = await Prescription.find({
    visit_id: req.params.visitId,
  }).sort({ createdAt: -1 });
  res.json(prescriptions);
});

export {
  createPrescription,
  getPrescriptions,
  getPrescriptionById,
  updatePrescription,
  updatePrescriptionStatus,
  getPrescriptionsByPatient,
  getPrescriptionsByVisit,
};

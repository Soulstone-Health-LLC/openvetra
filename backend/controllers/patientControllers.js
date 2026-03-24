import asyncHandler from "express-async-handler";
import Patient from "../models/patientModel.js";

// ─── CREATE PATIENT ───────────────────────────────────────────────────────────
// @desc    Create a new patient record
// @route   POST /api/v1/patients/
// @access  Admin, Super User, Veterinarian, Vet Tech
const createPatient = asyncHandler(async (req, res) => {
  const {
    name,
    species,
    breed,
    sex,
    is_altered,
    date_of_birth,
    approximate_age,
    color,
    microchip_number,
    client_id,
    location_id,
    notes,
  } = req.body;

  const patient = new Patient({
    name,
    species,
    breed,
    sex,
    is_altered,
    date_of_birth,
    approximate_age,
    color,
    microchip_number: microchip_number || undefined,
    client_id,
    location_id,
    notes,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  patient._changedBy = req.user._id;

  try {
    await patient.save();
  } catch (err) {
    if (err.code === 11000) {
      res.status(400);
      throw new Error("A patient with that microchip number already exists");
    }
    throw err;
  }

  res.status(201).json(patient);
});

// ─── LIST ALL PATIENTS ────────────────────────────────────────────────────────
// @desc    Get all patient records
// @route   GET /api/v1/patients/
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getPatients = asyncHandler(async (req, res) => {
  const patients = await Patient.find({}).sort({ name: 1 });
  res.json(patients);
});

// ─── GET PATIENT BY ID ────────────────────────────────────────────────────────
// @desc    Get a single patient record by ID
// @route   GET /api/v1/patients/:id
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getPatientById = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);

  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  res.json(patient);
});

// ─── UPDATE PATIENT ───────────────────────────────────────────────────────────
// @desc    Update a patient record
// @route   PUT /api/v1/patients/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const updatePatient = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);

  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  const {
    name,
    species,
    breed,
    sex,
    is_altered,
    date_of_birth,
    approximate_age,
    color,
    microchip_number,
    client_id,
    location_id,
    is_active,
    notes,
  } = req.body;

  if (name !== undefined) patient.name = name;
  if (species !== undefined) patient.species = species;
  if (breed !== undefined) patient.breed = breed || undefined;
  if (sex !== undefined) patient.sex = sex || undefined;
  if (is_altered !== undefined) patient.is_altered = is_altered;
  if (date_of_birth !== undefined)
    patient.date_of_birth = date_of_birth || undefined;
  if (approximate_age !== undefined)
    patient.approximate_age = approximate_age || undefined;
  if (color !== undefined) patient.color = color || undefined;
  if (microchip_number !== undefined)
    patient.microchip_number = microchip_number || undefined;
  if (client_id !== undefined) patient.client_id = client_id;
  if (location_id !== undefined) patient.location_id = location_id || undefined;
  if (is_active !== undefined) patient.is_active = is_active;
  if (notes !== undefined) patient.notes = notes || undefined;

  patient.updated_by = req.user._id;
  patient._changedBy = req.user._id;

  try {
    await patient.save();
  } catch (err) {
    if (err.code === 11000) {
      res.status(400);
      throw new Error("A patient with that microchip number already exists");
    }
    throw err;
  }

  res.json(patient);
});

// ─── MARK PATIENT AS DECEASED ─────────────────────────────────────────────────
// @desc    Mark a patient as deceased
// @route   PUT /api/v1/patients/:id/deceased
// @access  Admin, Super User, Veterinarian
const markDeceased = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);

  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  patient.is_deceased = true;
  patient.deceased_date = req.body?.deceased_date || new Date();
  patient.updated_by = req.user._id;
  patient._changedBy = req.user._id;
  await patient.save();

  res.json(patient);
});

// ─── GET CLINICAL TIMELINE ────────────────────────────────────────────────────
// @desc    Get full clinical timeline for a patient
// @route   GET /api/v1/patients/:id/timeline
// @access  Admin, Super User, Veterinarian, Vet Tech
const getTimeline = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);

  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  // Placeholder — populated when visits, vaccinations, prescriptions,
  // diagnoses, and lab results are implemented.
  res.json({
    patient_id: patient._id,
    visits: [],
    vaccinations: [],
    prescriptions: [],
    diagnoses: [],
    lab_results: [],
  });
});

// ─── LIST PATIENTS BY CLIENT ──────────────────────────────────────────────────
// @desc    List all patients belonging to a client
// @route   GET /api/v1/patients/client/:clientId
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getPatientsByClient = asyncHandler(async (req, res) => {
  const patients = await Patient.find({ client_id: req.params.clientId }).sort({
    name: 1,
  });
  res.json(patients);
});

export {
  createPatient,
  getPatients,
  getPatientById,
  updatePatient,
  markDeceased,
  getTimeline,
  getPatientsByClient,
};

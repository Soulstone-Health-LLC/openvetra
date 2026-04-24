import asyncHandler from "express-async-handler";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import Patient from "../models/patientModel.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import Visit from "../models/visitModel.js";
import Vaccination from "../models/vaccinationModel.js";
import Prescription from "../models/prescriptionModel.js";
import Diagnosis from "../models/diagnosisModel.js";
import LabResult from "../models/labResultModel.js";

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
    primary_client_id,
    additional_client_ids,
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
    primary_client_id,
    additional_client_ids,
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
// @desc    Get patient records with server-side pagination, filtering, search
// @route   GET /api/v1/patients/
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getPatients = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(2000, Math.max(1, parseInt(req.query.limit) || 25));
  const skip = (page - 1) * limit;
  const { search, species, status } = req.query;

  // Initial match on indexed fields
  const initialMatch = {};
  if (species) initialMatch.species = species;
  if (status === "active") {
    initialMatch.is_active = true;
    initialMatch.is_deceased = { $ne: true };
  } else if (status === "inactive") {
    initialMatch.is_active = false;
    initialMatch.is_deceased = { $ne: true };
  } else if (status === "deceased") {
    initialMatch.is_deceased = true;
  }
  // status === "all" → no filter

  const pipeline = [
    { $match: initialMatch },
    {
      $lookup: {
        from: "clients",
        localField: "primary_client_id",
        foreignField: "_id",
        pipeline: [{ $project: { first_name: 1, last_name: 1 } }],
        as: "primaryClientArr",
      },
    },
    {
      $addFields: { primaryClient: { $arrayElemAt: ["$primaryClientArr", 0] } },
    },
    { $project: { primaryClientArr: 0 } },
  ];

  // Text search across name, breed, and primary client name
  if (search?.trim()) {
    pipeline.push({
      $match: {
        $or: [
          { name: { $regex: search.trim(), $options: "i" } },
          { breed: { $regex: search.trim(), $options: "i" } },
          {
            $expr: {
              $regexMatch: {
                input: {
                  $concat: [
                    { $ifNull: ["$primaryClient.first_name", ""] },
                    " ",
                    { $ifNull: ["$primaryClient.last_name", ""] },
                  ],
                },
                regex: search.trim(),
                options: "i",
              },
            },
          },
        ],
      },
    });
  }

  pipeline.push({ $sort: { name: 1 } });

  const [result] = await Patient.aggregate([
    ...pipeline,
    {
      $facet: {
        data: [{ $skip: skip }, { $limit: limit }],
        total: [{ $count: "count" }],
      },
    },
  ]);

  const data = result?.data ?? [];
  const total = result?.total[0]?.count ?? 0;

  res.json({ data, total, pages: Math.max(1, Math.ceil(total / limit)), page });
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
    primary_client_id,
    additional_client_ids,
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
  if (primary_client_id !== undefined)
    patient.primary_client_id = primary_client_id;
  if (additional_client_ids !== undefined)
    patient.additional_client_ids = additional_client_ids;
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

  const markingDeceased = req.body?.is_deceased !== false;
  patient.is_deceased = markingDeceased;
  patient.deceased_date = markingDeceased
    ? req.body?.deceased_date || new Date()
    : null;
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

  const filter = { patient_id: patient._id };

  const [visits, vaccinations, prescriptions, diagnoses, lab_results] =
    await Promise.all([
      Visit.find(filter).sort({ visit_date: -1 }).lean(),
      Vaccination.find(filter).sort({ administered_at: -1 }).lean(),
      Prescription.find(filter).sort({ start_date: -1 }).lean(),
      Diagnosis.find(filter).sort({ diagnosed_at: -1 }).lean(),
      LabResult.find(filter).sort({ collected_at: -1, createdAt: -1 }).lean(),
    ]);

  // Merge into a single reverse-chronological timeline
  const entries = [
    ...visits.map((r) => ({ type: "visit", date: r.visit_date, record: r })),
    ...vaccinations.map((r) => ({
      type: "vaccination",
      date: r.administered_at,
      record: r,
    })),
    ...prescriptions.map((r) => ({
      type: "prescription",
      date: r.start_date,
      record: r,
    })),
    ...diagnoses.map((r) => ({
      type: "diagnosis",
      date: r.diagnosed_at,
      record: r,
    })),
    ...lab_results.map((r) => ({
      type: "lab_result",
      date: r.collected_at ?? r.createdAt,
      record: r,
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  res.json({
    patient_id: patient._id,
    visits,
    vaccinations,
    prescriptions,
    diagnoses,
    lab_results,
    timeline: entries,
  });
});

// ─── LIST PATIENTS BY CLIENT ──────────────────────────────────────────────────
// @desc    List all patients belonging to a client
// @route   GET /api/v1/patients/client/:clientId
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getPatientsByClient = asyncHandler(async (req, res) => {
  const patients = await Patient.find({
    $or: [
      { primary_client_id: req.params.clientId },
      { additional_client_ids: req.params.clientId },
    ],
  }).sort({
    name: 1,
  });
  res.json(patients);
});

// ─── UPLOAD PATIENT PHOTO ──────────────────────────────────────────────────────
// @desc    Upload or replace a patient photo
// @route   POST /api/v1/patients/:id/photo
// @access  Admin, Staff
const uploadPatientPhoto = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("No file uploaded");
  }

  const patient = await Patient.findById(req.params.id);
  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  // Delete old photo from disk if one exists
  if (patient.photo_url) {
    const oldPath = path.join(
      __dirname,
      "..",
      patient.photo_url.replace(/^\//, ""),
    );
    fs.unlink(oldPath, () => {}); // fire-and-forget
  }

  patient.photo_url = `/uploads/patients/${req.file.filename}`;
  patient.updated_by = req.user._id;
  patient._changedBy = req.user._id;
  await patient.save();

  res.json({ photo_url: patient.photo_url });
});

// ─── CLEAR PATIENT PHOTO ───────────────────────────────────────────────────────
// @desc    Remove a patient’s photo
// @route   DELETE /api/v1/patients/:id/photo
// @access  Admin, Staff
const clearPatientPhoto = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  if (patient.photo_url) {
    const oldPath = path.join(
      __dirname,
      "..",
      patient.photo_url.replace(/^\//, ""),
    );
    fs.unlink(oldPath, () => {}); // fire-and-forget
    patient.photo_url = null;
    patient.updated_by = req.user._id;
    patient._changedBy = req.user._id;
    await patient.save();
  }

  res.json({ message: "Photo removed" });
});

export {
  createPatient,
  getPatients,
  getPatientById,
  updatePatient,
  markDeceased,
  getTimeline,
  getPatientsByClient,
  uploadPatientPhoto,
  clearPatientPhoto,
};

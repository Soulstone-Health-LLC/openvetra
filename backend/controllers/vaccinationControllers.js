import asyncHandler from "express-async-handler";
import Vaccination from "../models/vaccinationModel.js";

// ─── RECORD VACCINATION ───────────────────────────────────────────────────────
// @desc    Create a new vaccination record
// @route   POST /api/v1/vaccinations/
// @access  Admin, Super User, Veterinarian, Vet Tech
const createVaccination = asyncHandler(async (req, res) => {
  const {
    patient_id,
    visit_id,
    location_id,
    vaccine_name,
    manufacturer,
    lot_number,
    serial_number,
    administered_at,
    expiration_date,
    due_date,
    administered_by,
    notes,
  } = req.body;

  const vaccination = new Vaccination({
    patient_id,
    visit_id,
    location_id,
    vaccine_name,
    manufacturer,
    lot_number,
    serial_number,
    administered_at,
    expiration_date,
    due_date,
    administered_by,
    notes,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  vaccination._changedBy = req.user._id;
  await vaccination.save();

  res.status(201).json(vaccination);
});

// ─── LIST ALL VACCINATIONS ────────────────────────────────────────────────────
// @desc    Get all vaccination records
// @route   GET /api/v1/vaccinations/
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVaccinations = asyncHandler(async (req, res) => {
  const vaccinations = await Vaccination.find({}).sort({ administered_at: -1 });
  res.json(vaccinations);
});

// ─── GET VACCINATION BY ID ────────────────────────────────────────────────────
// @desc    Get a single vaccination record by ID
// @route   GET /api/v1/vaccinations/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVaccinationById = asyncHandler(async (req, res) => {
  const vaccination = await Vaccination.findById(req.params.id);

  if (!vaccination) {
    res.status(404);
    throw new Error("Vaccination record not found");
  }

  res.json(vaccination);
});

// ─── UPDATE VACCINATION ───────────────────────────────────────────────────────
// @desc    Update a vaccination record
// @route   PUT /api/v1/vaccinations/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const updateVaccination = asyncHandler(async (req, res) => {
  const vaccination = await Vaccination.findById(req.params.id);

  if (!vaccination) {
    res.status(404);
    throw new Error("Vaccination record not found");
  }

  const {
    visit_id,
    location_id,
    vaccine_name,
    manufacturer,
    lot_number,
    serial_number,
    administered_at,
    expiration_date,
    due_date,
    administered_by,
    notes,
    hidden_from_overdue,
  } = req.body;

  if (visit_id !== undefined) vaccination.visit_id = visit_id || undefined;
  if (location_id !== undefined) vaccination.location_id = location_id;
  if (vaccine_name !== undefined) vaccination.vaccine_name = vaccine_name;
  if (manufacturer !== undefined)
    vaccination.manufacturer = manufacturer || undefined;
  if (lot_number !== undefined)
    vaccination.lot_number = lot_number || undefined;
  if (serial_number !== undefined)
    vaccination.serial_number = serial_number || undefined;
  if (administered_at !== undefined)
    vaccination.administered_at = administered_at;
  if (expiration_date !== undefined)
    vaccination.expiration_date = expiration_date || undefined;
  if (due_date !== undefined) vaccination.due_date = due_date || undefined;
  if (administered_by !== undefined)
    vaccination.administered_by = administered_by || undefined;
  if (notes !== undefined) vaccination.notes = notes || undefined;
  if (hidden_from_overdue !== undefined)
    vaccination.hidden_from_overdue = hidden_from_overdue;

  vaccination.updated_by = req.user._id;
  vaccination._changedBy = req.user._id;
  await vaccination.save();

  res.json(vaccination);
});

// ─── DELETE VACCINATION ───────────────────────────────────────────────────────
// @desc    Delete a vaccination record
// @route   DELETE /api/v1/vaccinations/:id
// @access  Admin, Super User
const deleteVaccination = asyncHandler(async (req, res) => {
  const vaccination = await Vaccination.findByIdAndDelete(req.params.id, {
    _changedBy: req.user._id,
  });

  if (!vaccination) {
    res.status(404);
    throw new Error("Vaccination record not found");
  }

  res.json({ message: "Vaccination record deleted" });
});

// ─── LIST VACCINATIONS BY PATIENT ────────────────────────────────────────────
// @desc    Get all vaccination records for a specific patient
// @route   GET /api/v1/vaccinations/patient/:patientId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVaccinationsByPatient = asyncHandler(async (req, res) => {
  const vaccinations = await Vaccination.find({
    patient_id: req.params.patientId,
  }).sort({ administered_at: -1 });
  res.json(vaccinations);
});

// ─── DUE DASHBOARD ────────────────────────────────────────────────────────────
// @desc    Get overdue and due-soon vaccination records with patient names
// @route   GET /api/v1/vaccinations/dashboard
// @access  Admin, Super User, Veterinarian, Vet Tech
const getDueDashboard = asyncHandler(async (req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const in30 = new Date(today);
  in30.setDate(in30.getDate() + 30);
  in30.setHours(23, 59, 59, 999);

  const [result] = await Vaccination.aggregate([
    // Only consider records that have a due_date and are not already far future
    { $match: { due_date: { $exists: true, $ne: null, $lte: in30 } } },
    // Join patient (name + primary_client_id)
    {
      $lookup: {
        from: "patients",
        localField: "patient_id",
        foreignField: "_id",
        pipeline: [{ $project: { name: 1, primary_client_id: 1 } }],
        as: "patient",
      },
    },
    { $unwind: { path: "$patient", preserveNullAndEmptyArrays: true } },
    // Join client (name, phone, email) via patient.primary_client_id
    {
      $lookup: {
        from: "clients",
        localField: "patient.primary_client_id",
        foreignField: "_id",
        pipeline: [
          { $project: { first_name: 1, last_name: 1, phone: 1, email: 1 } },
        ],
        as: "client",
      },
    },
    { $unwind: { path: "$client", preserveNullAndEmptyArrays: true } },
    // Keep only the fields needed for the dashboard
    {
      $project: {
        vaccine_name: 1,
        due_date: 1,
        patient_id: 1,
        "patient._id": 1,
        "patient.name": 1,
        "client._id": 1,
        "client.first_name": 1,
        "client.last_name": 1,
        "client.phone": 1,
        "client.email": 1,
        hidden_from_overdue: 1,
        bucket: {
          $cond: {
            if: { $lt: ["$due_date", today] },
            then: "overdue",
            else: "dueSoon",
          },
        },
      },
    },
    // Split into overdue / dueSoon buckets with a capped result set and total counts
    {
      $facet: {
        overdueData: [
          { $match: { bucket: "overdue", hidden_from_overdue: { $ne: true } } },
          { $sort: { due_date: 1 } },
          { $limit: 50 },
        ],
        overdueTotalCount: [
          { $match: { bucket: "overdue", hidden_from_overdue: { $ne: true } } },
          { $count: "count" },
        ],
        dueSoonData: [
          { $match: { bucket: "dueSoon" } },
          { $sort: { due_date: 1 } },
          { $limit: 50 },
        ],
        dueSoonTotalCount: [
          { $match: { bucket: "dueSoon" } },
          { $count: "count" },
        ],
      },
    },
  ]);

  res.json({
    overdue: result.overdueData,
    overdueTotalCount: result.overdueTotalCount[0]?.count ?? 0,
    dueSoon: result.dueSoonData,
    dueSoonTotalCount: result.dueSoonTotalCount[0]?.count ?? 0,
  });
});

// ─── LIST VACCINATIONS BY VISIT ───────────────────────────────────────────────
// @desc    Get all vaccinations for a specific visit
// @route   GET /api/v1/vaccinations/visit/:visitId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVaccinationsByVisit = asyncHandler(async (req, res) => {
  const vaccinations = await Vaccination.find({
    visit_id: req.params.visitId,
  }).sort({ createdAt: -1 });
  res.json(vaccinations);
});

export {
  createVaccination,
  getVaccinations,
  getVaccinationById,
  updateVaccination,
  deleteVaccination,
  getVaccinationsByPatient,
  getVaccinationsByVisit,
  getDueDashboard,
};

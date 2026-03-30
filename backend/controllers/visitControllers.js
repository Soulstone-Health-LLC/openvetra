import asyncHandler from "express-async-handler";
import Visit from "../models/visitModel.js";

// ─── CREATE VISIT ─────────────────────────────────────────────────────────────
// @desc    Create a new visit record
// @route   POST /api/v1/visits/
// @access  Admin, Super User, Veterinarian, Vet Tech
const createVisit = asyncHandler(async (req, res) => {
  const {
    patient_id,
    appointment_id,
    location_id,
    provider_id,
    visit_date,
    chief_complaint,
    weight_kg,
    temperature_c,
    heart_rate_bpm,
    respiratory_rate,
    subjective,
    objective,
    assessment,
    plan,
    additional_notes,
    status,
  } = req.body;

  if (!appointment_id) {
    res.status(400);
    throw new Error("Appointment is required. All visits must be linked to an appointment.");
  }

  const visit = new Visit({
    patient_id,
    appointment_id,
    location_id,
    provider_id,
    visit_date,
    chief_complaint,
    weight_kg,
    temperature_c,
    heart_rate_bpm,
    respiratory_rate,
    subjective,
    objective,
    assessment,
    plan,
    additional_notes,
    status,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  visit._changedBy = req.user._id;
  await visit.save();

  res.status(201).json(visit);
});

// ─── LIST ALL VISITS ──────────────────────────────────────────────────────────
// ─── LIST ALL VISITS ──────────────────────────────────────────────────────────
// @desc    Get all visits, with optional query filters:
//            ?date=YYYY-MM-DD  — visits whose visit_date falls on that calendar day
// @route   GET /api/v1/visits/
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVisits = asyncHandler(async (req, res) => {
  const filter = {};

  if (req.query.start && req.query.end) {
    const start = new Date(req.query.start);
    const end = new Date(req.query.end);
    if (!isNaN(start) && !isNaN(end)) {
      filter.visit_date = { $gte: start, $lte: end };
    }
  } else if (req.query.date) {
    const day = new Date(req.query.date);
    if (!isNaN(day.getTime())) {
      const start = new Date(day);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(day);
      end.setUTCHours(23, 59, 59, 999);
      filter.visit_date = { $gte: start, $lte: end };
    }
  }

  const visits = await Visit.find(filter).sort({ visit_date: -1 });
  res.json(visits);
});

// ─── GET VISIT BY ID ──────────────────────────────────────────────────────────
// @desc    Get a single visit by ID
// @route   GET /api/v1/visits/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVisitById = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id);

  if (!visit) {
    res.status(404);
    throw new Error("Visit not found");
  }

  res.json(visit);
});

// ─── UPDATE VISIT ─────────────────────────────────────────────────────────────
// @desc    Update a visit record
// @route   PUT /api/v1/visits/:id
// @access  Admin, Super User, Veterinarian, Vet Tech
const updateVisit = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id);

  if (!visit) {
    res.status(404);
    throw new Error("Visit not found");
  }

  const {
    appointment_id,
    location_id,
    provider_id,
    visit_date,
    chief_complaint,
    weight_kg,
    temperature_c,
    heart_rate_bpm,
    respiratory_rate,
    subjective,
    objective,
    assessment,
    plan,
    additional_notes,
  } = req.body;

  if (appointment_id !== undefined && appointment_id)
    visit.appointment_id = appointment_id;
  if (location_id !== undefined) visit.location_id = location_id;
  if (provider_id !== undefined) visit.provider_id = provider_id || undefined;
  if (visit_date !== undefined) visit.visit_date = visit_date;
  if (chief_complaint !== undefined)
    visit.chief_complaint = chief_complaint || undefined;
  if (weight_kg !== undefined) visit.weight_kg = weight_kg ?? undefined;
  if (temperature_c !== undefined)
    visit.temperature_c = temperature_c ?? undefined;
  if (heart_rate_bpm !== undefined)
    visit.heart_rate_bpm = heart_rate_bpm ?? undefined;
  if (respiratory_rate !== undefined)
    visit.respiratory_rate = respiratory_rate ?? undefined;
  if (subjective !== undefined) visit.subjective = subjective || undefined;
  if (objective !== undefined) visit.objective = objective || undefined;
  if (assessment !== undefined) visit.assessment = assessment || undefined;
  if (plan !== undefined) visit.plan = plan || undefined;
  if (additional_notes !== undefined)
    visit.additional_notes = additional_notes || undefined;

  visit.updated_by = req.user._id;
  visit._changedBy = req.user._id;
  await visit.save();

  res.json(visit);
});

// ─── MARK VISIT COMPLETE ──────────────────────────────────────────────────────
// @desc    Mark a visit as completed
// @route   PUT /api/v1/visits/:id/complete
// @access  Admin, Super User, Veterinarian
const completeVisit = asyncHandler(async (req, res) => {
  const visit = await Visit.findById(req.params.id);

  if (!visit) {
    res.status(404);
    throw new Error("Visit not found");
  }

  visit.status = "completed";
  visit.updated_by = req.user._id;
  visit._changedBy = req.user._id;
  await visit.save();

  res.json(visit);
});

// ─── LIST VISITS BY PATIENT ───────────────────────────────────────────────────
// @desc    Get all visits for a specific patient
// @route   GET /api/v1/visits/patient/:patientId
// @access  Admin, Super User, Veterinarian, Vet Tech
const getVisitsByPatient = asyncHandler(async (req, res) => {
  const visits = await Visit.find({ patient_id: req.params.patientId }).sort({
    visit_date: -1,
  });
  res.json(visits);
});

export {
  createVisit,
  getVisits,
  getVisitById,
  updateVisit,
  completeVisit,
  getVisitsByPatient,
};

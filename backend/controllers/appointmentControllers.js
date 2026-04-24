import asyncHandler from "express-async-handler";
import Appointment from "../models/appointmentModel.js";

// ─── CREATE APPOINTMENT ───────────────────────────────────────────────────────
// @desc    Create a new appointment
// @route   POST /api/v1/appointments/
// @access  Admin, Super User, Veterinarian, Receptionist
const createAppointment = asyncHandler(async (req, res) => {
  const {
    patient_id,
    client_id,
    location_id,
    provider_id,
    scheduled_at,
    duration_minutes,
    appointment_type,
    status,
    reason,
    notes,
  } = req.body;

  const appointment = new Appointment({
    patient_id,
    client_id,
    location_id,
    provider_id,
    scheduled_at,
    duration_minutes,
    appointment_type,
    status,
    reason,
    notes,
    created_by: req.user._id,
    updated_by: req.user._id,
  });
  appointment._changedBy = req.user._id;
  await appointment.save();

  res.status(201).json(appointment);
});

// ─── LIST ALL APPOINTMENTS ────────────────────────────────────────────────────
// @desc    Get all appointments, with optional query filters:
//            ?date=YYYY-MM-DD       — appointments scheduled on that calendar day
//            ?provider_id=id[,id]   — one or more provider IDs (comma-separated)
//            ?location_id=id[,id]   — one or more location IDs (comma-separated)
// @route   GET /api/v1/appointments/
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getAppointments = asyncHandler(async (req, res) => {
  const filter = {};

  if (req.query.start && req.query.end) {
    const start = new Date(req.query.start);
    const end = new Date(req.query.end);
    if (!isNaN(start) && !isNaN(end)) {
      filter.scheduled_at = { $gte: start, $lte: end };
    }
  } else if (req.query.date) {
    const day = new Date(req.query.date);
    if (!isNaN(day.getTime())) {
      const start = new Date(day);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(day);
      end.setUTCHours(23, 59, 59, 999);
      filter.scheduled_at = { $gte: start, $lte: end };
    }
  }

  if (req.query.provider_id) {
    const ids = req.query.provider_id
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.length === 1) filter.provider_id = ids[0];
    else if (ids.length > 1) filter.provider_id = { $in: ids };
  }

  if (req.query.location_id) {
    const ids = req.query.location_id
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.length === 1) filter.location_id = ids[0];
    else if (ids.length > 1) filter.location_id = { $in: ids };
  }

  const pipeline = [{ $match: filter }];

  // Embed patient data so the frontend doesn't need a separate patients fetch
  pipeline.push(
    {
      $lookup: {
        from: "patients",
        localField: "patient_id",
        foreignField: "_id",
        pipeline: [
          {
            $project: {
              name: 1,
              species: 1,
              breed: 1,
              sex: 1,
              is_altered: 1,
              is_deceased: 1,
              date_of_birth: 1,
              approximate_age: 1,
              microchip_number: 1,
              photo_url: 1,
            },
          },
        ],
        as: "patientArr",
      },
    },
    { $addFields: { patient: { $arrayElemAt: ["$patientArr", 0] } } },
    { $project: { patientArr: 0 } },
  );

  pipeline.push({ $sort: { scheduled_at: 1 } });

  const appointments = await Appointment.aggregate(pipeline);
  res.json(appointments);
});

// ─── GET APPOINTMENT BY ID ────────────────────────────────────────────────────
// @desc    Get a single appointment by ID
// @route   GET /api/v1/appointments/:id
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getAppointmentById = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);

  if (!appointment) {
    res.status(404);
    throw new Error("Appointment not found");
  }

  res.json(appointment);
});

// ─── UPDATE APPOINTMENT ───────────────────────────────────────────────────────
// @desc    Update an appointment
// @route   PUT /api/v1/appointments/:id
// @access  Admin, Super User, Veterinarian, Receptionist
const updateAppointment = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);

  if (!appointment) {
    res.status(404);
    throw new Error("Appointment not found");
  }

  const {
    patient_id,
    client_id,
    location_id,
    provider_id,
    scheduled_at,
    duration_minutes,
    appointment_type,
    status,
    reason,
    notes,
  } = req.body;

  if (patient_id !== undefined) appointment.patient_id = patient_id;
  if (client_id !== undefined) appointment.client_id = client_id;
  if (location_id !== undefined) appointment.location_id = location_id;
  if (provider_id !== undefined)
    appointment.provider_id = provider_id || undefined;
  if (scheduled_at !== undefined) appointment.scheduled_at = scheduled_at;
  if (duration_minutes !== undefined)
    appointment.duration_minutes = duration_minutes;
  if (appointment_type !== undefined)
    appointment.appointment_type = appointment_type || undefined;
  if (status !== undefined) appointment.status = status;
  if (reason !== undefined) appointment.reason = reason || undefined;
  if (notes !== undefined) appointment.notes = notes || undefined;

  appointment.updated_by = req.user._id;
  appointment._changedBy = req.user._id;
  await appointment.save();

  res.json(appointment);
});

// ─── UPDATE APPOINTMENT STATUS ────────────────────────────────────────────────
// @desc    Update appointment status
// @route   PUT /api/v1/appointments/:id/status
// @access  Admin, Super User, Veterinarian, Receptionist
const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);

  if (!appointment) {
    res.status(404);
    throw new Error("Appointment not found");
  }

  const { status } = req.body;

  if (!status) {
    res.status(400);
    throw new Error("Status is required");
  }

  appointment.status = status;
  appointment.updated_by = req.user._id;
  appointment._changedBy = req.user._id;
  await appointment.save();

  res.json(appointment);
});

// ─── DELETE APPOINTMENT ───────────────────────────────────────────────────────
// @desc    Delete an appointment
// @route   DELETE /api/v1/appointments/:id
// @access  Admin, Super User
const deleteAppointment = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);

  if (!appointment) {
    res.status(404);
    throw new Error("Appointment not found");
  }

  appointment._changedBy = req.user._id;
  await Appointment.findByIdAndDelete(req.params.id, {
    _changedBy: req.user._id,
  });

  res.json({ message: "Appointment deleted" });
});

// ─── LIST APPOINTMENTS BY PATIENT ────────────────────────────────────────────
// @desc    List all appointments for a patient
// @route   GET /api/v1/appointments/patient/:patientId
// @access  Private
const getAppointmentsByPatient = asyncHandler(async (req, res) => {
  const appointments = await Appointment.find({
    patient_id: req.params.patientId,
  }).sort({ scheduled_at: 1 });

  res.json(appointments);
});

export {
  createAppointment,
  getAppointments,
  getAppointmentById,
  updateAppointment,
  updateAppointmentStatus,
  deleteAppointment,
  getAppointmentsByPatient,
};

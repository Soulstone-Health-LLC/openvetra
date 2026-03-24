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
// @desc    Get all appointments
// @route   GET /api/v1/appointments/
// @access  Admin, Super User, Veterinarian, Vet Tech, Receptionist
const getAppointments = asyncHandler(async (req, res) => {
  const appointments = await Appointment.find({}).sort({ scheduled_at: 1 });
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

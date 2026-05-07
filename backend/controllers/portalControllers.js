import asyncHandler from "express-async-handler";
import Client from "../models/clientModel.js";
import Patient from "../models/patientModel.js";
import Appointment from "../models/appointmentModel.js";
import Vaccination from "../models/vaccinationModel.js";
import Visit from "../models/visitModel.js";
import Prescription from "../models/prescriptionModel.js";

// ─── HELPERS ──────────────────────────────────────────────────────────────────

// Find the active client linked to the authenticated portal user
const getPortalClient = (userId) =>
  Client.findOne({ portal_user_id: userId, is_active: true });

// Find an active patient that belongs to the portal user's linked client.
// Returns null if the patient doesn't exist or belongs to a different client.
const getOwnPatient = async (userId, patientId) => {
  const client = await getPortalClient(userId);
  if (!client) return null;
  return Patient.findOne({
    _id: patientId,
    $or: [
      { primary_client_id: client._id },
      { additional_client_ids: client._id },
    ],
    is_active: true,
  });
};

// ─── GET OWN PETS ─────────────────────────────────────────────────────────────
// @desc    List all active patients linked to the authenticated pet owner
// @route   GET /api/v1/portal/patients
// @access  Pet Owner
const getPortalPatients = asyncHandler(async (req, res) => {
  const client = await getPortalClient(req.user._id);
  if (!client) {
    res.status(403);
    throw new Error("No portal account linked to this user");
  }

  const patients = await Patient.find({
    $or: [
      { primary_client_id: client._id },
      { additional_client_ids: client._id },
    ],
    is_active: true,
  }).sort({ name: 1 });

  res.json(patients);
});

// ─── GET OWN PET PROFILE ──────────────────────────────────────────────────────
// @desc    Get own pet profile and health summary
// @route   GET /api/v1/portal/patients/:id
// @access  Pet Owner
const getPortalPatientById = asyncHandler(async (req, res) => {
  const patient = await getOwnPatient(req.user._id, req.params.id);
  if (!patient) {
    res.status(403);
    throw new Error("Patient not found or access denied");
  }

  // Quick health summary stats
  const [lastVisit, activePrescriptionCount, nextVaccination] =
    await Promise.all([
      Visit.findOne({ patient_id: patient._id, status: "signed-off" })
        .sort({ visit_date: -1 })
        .select(
          "visit_date weight_kg temperature_c heart_rate_bpm respiratory_rate",
        ),
      Prescription.countDocuments({
        patient_id: patient._id,
        status: "active",
      }),
      Vaccination.findOne({
        patient_id: patient._id,
        due_date: { $gt: new Date() },
      })
        .sort({ due_date: 1 })
        .select("vaccine_name due_date"),
    ]);

  res.json({
    ...patient.toObject(),
    health_summary: {
      last_visit_date: lastVisit?.visit_date ?? null,
      last_vitals: lastVisit
        ? {
            weight_kg: lastVisit.weight_kg ?? null,
            temperature_c: lastVisit.temperature_c ?? null,
            heart_rate_bpm: lastVisit.heart_rate_bpm ?? null,
            respiratory_rate: lastVisit.respiratory_rate ?? null,
          }
        : null,
      active_prescription_count: activePrescriptionCount,
      next_vaccination_due: nextVaccination
        ? {
            vaccine_name: nextVaccination.vaccine_name,
            due_date: nextVaccination.due_date,
          }
        : null,
    },
  });
});

// ─── GET OWN PET APPOINTMENTS ─────────────────────────────────────────────────
// @desc    List upcoming and past appointments for a pet
// @route   GET /api/v1/portal/patients/:id/appointments
// @access  Pet Owner
const getPortalAppointments = asyncHandler(async (req, res) => {
  const patient = await getOwnPatient(req.user._id, req.params.id);
  if (!patient) {
    res.status(403);
    throw new Error("Patient not found or access denied");
  }

  const appointments = await Appointment.find({ patient_id: patient._id })
    .sort({ scheduled_at: -1 })
    .populate("location_id", "name address_line1 city state")
    .populate("provider_id", "email");

  res.json(appointments);
});

// ─── GET OWN PET VACCINATIONS ─────────────────────────────────────────────────
// @desc    List vaccination records and due dates for a pet
// @route   GET /api/v1/portal/patients/:id/vaccinations
// @access  Pet Owner
const getPortalVaccinations = asyncHandler(async (req, res) => {
  const patient = await getOwnPatient(req.user._id, req.params.id);
  if (!patient) {
    res.status(403);
    throw new Error("Patient not found or access denied");
  }

  const vaccinations = await Vaccination.find({ patient_id: patient._id })
    .sort({ administered_at: -1 })
    .populate("administered_by", "email");

  res.json(vaccinations);
});

// ─── GET OWN PET VISIT SUMMARIES ──────────────────────────────────────────────
// @desc    List completed visit summaries for a pet
//          PRD: SOAP assessment field only — subjective, objective, and plan are
//          never exposed to the pet owner portal
// @route   GET /api/v1/portal/patients/:id/visits
// @access  Pet Owner
const getPortalVisits = asyncHandler(async (req, res) => {
  const patient = await getOwnPatient(req.user._id, req.params.id);
  if (!patient) {
    res.status(403);
    throw new Error("Patient not found or access denied");
  }

  const visits = await Visit.find({
    patient_id: patient._id,
    status: "signed-off",
  })
    .sort({ visit_date: -1 })
    .select("-subjective -objective -plan")
    .populate("rendering_provider_id", "email");

  res.json(visits);
});

// ─── GET OWN PET ACTIVE PRESCRIPTIONS ────────────────────────────────────────
// @desc    List active prescriptions for a pet
// @route   GET /api/v1/portal/patients/:id/prescriptions
// @access  Pet Owner
const getPortalPrescriptions = asyncHandler(async (req, res) => {
  const patient = await getOwnPatient(req.user._id, req.params.id);
  if (!patient) {
    res.status(403);
    throw new Error("Patient not found or access denied");
  }

  const prescriptions = await Prescription.find({
    patient_id: patient._id,
    status: "active",
  })
    .sort({ start_date: -1 })
    .populate("prescribed_by", "email");

  res.json(prescriptions);
});

export {
  getPortalPatients,
  getPortalPatientById,
  getPortalAppointments,
  getPortalVaccinations,
  getPortalVisits,
  getPortalPrescriptions,
};

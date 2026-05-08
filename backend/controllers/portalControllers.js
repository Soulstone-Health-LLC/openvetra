import asyncHandler from "express-async-handler";
import Client from "../models/clientModel.js";
import Patient from "../models/patientModel.js";
import Appointment from "../models/appointmentModel.js";
import Vaccination from "../models/vaccinationModel.js";
import Visit from "../models/visitModel.js";
import Prescription from "../models/prescriptionModel.js";
import LabOrder from "../models/labOrderModel.js";
import ServiceItem from "../models/serviceItemModel.js";
import Diagnosis from "../models/diagnosisModel.js";
import Charge from "../models/chargeModel.js";
import Payment from "../models/paymentModel.js";
import PaymentAllocation from "../models/paymentAllocationModel.js";
import Person from "../models/personModel.js";
import { getVisitSummaryPDF } from "./visitControllers.js";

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

// ─── GET OWN CLIENT PROFILE ────────────────────────────────────────────────
// @desc    Return the client record linked to the authenticated portal user
// @route   GET /api/v1/portal/client
// @access  Pet Owner
const getPortalClientProfile = asyncHandler(async (req, res) => {
  const client = await getPortalClient(req.user._id);
  if (!client) {
    res.status(403);
    throw new Error("No portal account linked to this user");
  }
  res.json(client);
});

// ─── UPDATE OWN CLIENT PROFILE ──────────────────────────────────────────────
// @desc    Update the client record linked to the authenticated portal user
// @route   PATCH /api/v1/portal/client
// @access  Pet Owner
const updatePortalClientProfile = asyncHandler(async (req, res) => {
  const client = await getPortalClient(req.user._id);
  if (!client) {
    res.status(403);
    throw new Error("No portal account linked to this user");
  }

  const {
    first_name,
    last_name,
    phone,
    address_line1,
    address_line2,
    city,
    state,
    zip_code,
  } = req.body;

  if (first_name !== undefined) client.first_name = first_name.trim();
  if (last_name !== undefined) client.last_name = last_name.trim();
  if (phone !== undefined) client.phone = phone.trim();
  if (address_line1 !== undefined) client.address_line1 = address_line1.trim();
  if (address_line2 !== undefined) client.address_line2 = address_line2.trim();
  if (city !== undefined) client.city = city.trim();
  if (state !== undefined) client.state = state;
  if (zip_code !== undefined) client.zip_code = zip_code.trim();

  client._changedBy = req.user._id;
  await client.save();

  res.json(client);
});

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

  // Health summary stats
  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const [
    nextAppointment,
    overdueVaccinations,
    upcomingVaccinations,
    expiredPrescriptions,
    expiringSoonPrescriptions,
  ] = await Promise.all([
    // Next future appointment that hasn't been cancelled or missed
    Appointment.findOne({
      patient_id: patient._id,
      scheduled_at: { $gt: now },
      status: { $in: ["scheduled", "confirmed", "checked-in", "in-progress"] },
    })
      .sort({ scheduled_at: 1 })
      .populate("location_id", "name city")
      .select("scheduled_at appointment_type status location_id"),

    // Overdue vaccinations: due_date in the past, not flagged hidden
    Vaccination.find({
      patient_id: patient._id,
      status: "recorded",
      due_date: { $exists: true, $ne: null, $lt: todayStart },
      hidden_from_overdue: { $ne: true },
    })
      .sort({ due_date: 1 })
      .select("vaccine_name due_date"),

    // Upcoming vaccinations: due within 30 days
    Vaccination.find({
      patient_id: patient._id,
      status: "recorded",
      due_date: { $gte: todayStart, $lte: in30 },
    })
      .sort({ due_date: 1 })
      .select("vaccine_name due_date"),

    // Expired active prescriptions: end_date in the past
    Prescription.find({
      patient_id: patient._id,
      status: "active",
      end_date: { $exists: true, $ne: null, $lt: now },
    })
      .sort({ end_date: 1 })
      .select("medication_name end_date"),

    // Prescriptions expiring within 30 days
    Prescription.find({
      patient_id: patient._id,
      status: "active",
      end_date: { $gte: now, $lte: in30 },
    })
      .sort({ end_date: 1 })
      .select("medication_name end_date"),
  ]);

  res.json({
    ...patient.toObject(),
    health_summary: {
      next_appointment: nextAppointment
        ? {
            scheduled_at: nextAppointment.scheduled_at,
            appointment_type: nextAppointment.appointment_type,
            status: nextAppointment.status,
            location: nextAppointment.location_id
              ? {
                  name: nextAppointment.location_id.name,
                  city: nextAppointment.location_id.city,
                }
              : null,
          }
        : null,
      overdue_vaccinations: overdueVaccinations.map((v) => ({
        vaccine_name: v.vaccine_name,
        due_date: v.due_date,
      })),
      upcoming_vaccinations: upcomingVaccinations.map((v) => ({
        vaccine_name: v.vaccine_name,
        due_date: v.due_date,
      })),
      expired_prescriptions: expiredPrescriptions.map((p) => ({
        medication_name: p.medication_name,
        end_date: p.end_date,
      })),
      expiring_soon_prescriptions: expiringSoonPrescriptions.map((p) => ({
        medication_name: p.medication_name,
        end_date: p.end_date,
      })),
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
    .populate("provider_id", "_id");

  // Resolve provider full names via Person records
  const providerIds = [
    ...new Set(
      appointments.map((a) => a.provider_id?._id?.toString()).filter(Boolean),
    ),
  ];
  const persons = await Person.find(
    { user_id: { $in: providerIds } },
    "user_id first_name last_name suffix",
  );
  const personByUserId = Object.fromEntries(
    persons.map((p) => [p.user_id.toString(), p]),
  );

  const result = appointments.map((appt) => {
    const apptObj = appt.toObject();
    const person = apptObj.provider_id?._id
      ? personByUserId[apptObj.provider_id._id.toString()]
      : null;
    apptObj.provider_name = person
      ? [person.first_name, person.last_name, person.suffix]
          .filter(Boolean)
          .join(" ")
      : null;
    return apptObj;
  });

  res.json(result);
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
    status: { $in: ["active", "completed", "discontinued"] },
  })
    .sort({ start_date: -1 })
    .populate("prescribed_by", "_id");

  // Resolve prescriber full names via Person records
  const prescriberIds = [
    ...new Set(
      prescriptions
        .map((p) => p.prescribed_by?._id?.toString())
        .filter(Boolean),
    ),
  ];
  const persons = await Person.find(
    { user_id: { $in: prescriberIds } },
    "user_id first_name last_name suffix",
  );
  const personByUserId = Object.fromEntries(
    persons.map((p) => [p.user_id.toString(), p]),
  );

  const result = prescriptions.map((rx) => {
    const rxObj = rx.toObject();
    const person = rxObj.prescribed_by?._id
      ? personByUserId[rxObj.prescribed_by._id.toString()]
      : null;
    rxObj.prescribed_by_name = person
      ? [person.first_name, person.last_name, person.suffix]
          .filter(Boolean)
          .join(" ")
      : null;
    return rxObj;
  });

  res.json(result);
});

// ─── GET OWN PET LAB ORDERS ───────────────────────────────────────────────────
// @desc    List lab orders for a pet (excludes records marked "in error")
// @route   GET /api/v1/portal/patients/:id/lab-orders
// @access  Pet Owner
const getPortalLabOrders = asyncHandler(async (req, res) => {
  const patient = await getOwnPatient(req.user._id, req.params.id);
  if (!patient) {
    res.status(404);
    throw new Error("Patient not found or access denied");
  }

  const labOrders = await LabOrder.find({
    patient_id: patient._id,
    status: { $ne: "in error" },
  }).sort({ resulted_at: -1, createdAt: -1 });

  res.json(labOrders);
});

// ─── GET OWN PET SERVICES ─────────────────────────────────────────────────────
// @desc    List service items rendered for a pet (excludes "in error" records)
// @route   GET /api/v1/portal/patients/:id/services
// @access  Pet Owner
const getPortalServiceItems = asyncHandler(async (req, res) => {
  const patient = await getOwnPatient(req.user._id, req.params.id);
  if (!patient) {
    res.status(404);
    throw new Error("Patient not found or access denied");
  }

  const serviceItems = await ServiceItem.find({
    patient_id: patient._id,
    status: { $ne: "in error" },
  }).sort({ createdAt: -1 });

  res.json(serviceItems);
});

// ─── GET OWN PET DIAGNOSES ───────────────────────────────────────────────────
// @desc    List diagnoses for a pet (excludes "in error" records)
// @route   GET /api/v1/portal/patients/:id/diagnoses
// @access  Pet Owner
const getPortalDiagnoses = asyncHandler(async (req, res) => {
  const patient = await getOwnPatient(req.user._id, req.params.id);
  if (!patient) {
    res.status(404);
    throw new Error("Patient not found or access denied");
  }

  const diagnoses = await Diagnosis.find({
    patient_id: patient._id,
    status: { $ne: "in error" },
  })
    .populate("diagnosed_by", "_id")
    .sort({ diagnosed_at: -1 });

  // Resolve diagnoser full names via Person records
  const diagnoserIds = [
    ...new Set(
      diagnoses.map((d) => d.diagnosed_by?._id?.toString()).filter(Boolean),
    ),
  ];
  const persons = await Person.find(
    { user_id: { $in: diagnoserIds } },
    "user_id first_name last_name suffix",
  );
  const personByUserId = Object.fromEntries(
    persons.map((p) => [p.user_id.toString(), p]),
  );

  const result = diagnoses.map((dx) => {
    const dxObj = dx.toObject();
    const person = dxObj.diagnosed_by?._id
      ? personByUserId[dxObj.diagnosed_by._id.toString()]
      : null;
    dxObj.diagnosed_by_name = person
      ? [person.first_name, person.last_name, person.suffix]
          .filter(Boolean)
          .join(" ")
      : null;
    return dxObj;
  });

  res.json(result);
});

// ─── GET OWN VISIT SUMMARY PDF ────────────────────────────────────────────────
// @desc    Stream the Clinical Visit Summary PDF for a visit the portal user owns
// @route   GET /api/v1/portal/patients/:patientId/visits/:visitId/pdf
// @access  Pet Owner
const getPortalVisitSummaryPDF = asyncHandler(async (req, res, next) => {
  const patient = await getOwnPatient(req.user._id, req.params.patientId);
  if (!patient) {
    res.status(404);
    throw new Error("Patient not found or access denied");
  }

  const visit = await Visit.findOne({
    _id: req.params.visitId,
    patient_id: patient._id,
  });
  if (!visit) {
    res.status(404);
    throw new Error("Visit not found or access denied");
  }

  // Reuse the existing PDF generator — just alias the visit id param
  req.params.id = req.params.visitId;
  return getVisitSummaryPDF(req, res, next);
});

// ─── GET OWN BILLING STATEMENT ────────────────────────────────────────────────
// @desc    Return posted charges, recorded payments, and balance for the portal
//          client. Supports optional ?date_from and ?date_to filters.
// @route   GET /api/v1/portal/statement
// @access  Pet Owner
const getPortalStatement = asyncHandler(async (req, res) => {
  const client = await getPortalClient(req.user._id);
  if (!client) {
    res.status(403);
    throw new Error("No portal account linked to this user");
  }

  const { date_from, date_to } = req.query;

  const chargeFilter = { client_id: client._id, status: "posted" };
  const paymentFilter = { client_id: client._id, status: "recorded" };

  if (date_from || date_to) {
    chargeFilter.posted_at = {};
    paymentFilter.payment_date = {};
    if (date_from) {
      chargeFilter.posted_at.$gte = new Date(date_from);
      paymentFilter.payment_date.$gte = new Date(date_from);
    }
    if (date_to) {
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      chargeFilter.posted_at.$lte = end;
      paymentFilter.payment_date.$lte = end;
    }
  }

  const [charges, payments] = await Promise.all([
    Charge.find(chargeFilter)
      .sort({ posted_at: -1 })
      .populate("patient_id", "name"),
    Payment.find(paymentFilter).sort({ payment_date: -1 }),
  ]);

  // Compute remaining balance per charge via allocation aggregation
  const chargeIds = charges.map((c) => c._id);
  const allocationTotals = await PaymentAllocation.aggregate([
    { $match: { charge_id: { $in: chargeIds } } },
    { $group: { _id: "$charge_id", total_allocated: { $sum: "$amount" } } },
  ]);

  const allocMap = {};
  for (const a of allocationTotals) {
    allocMap[String(a._id)] = a.total_allocated;
  }

  const annotatedCharges = charges.map((c) => {
    const obj = c.toObject();
    const allocated = allocMap[String(c._id)] ?? 0;
    obj.remaining_balance = Math.max(0, obj.total_amount - allocated);
    return obj;
  });

  const total_charges = charges.reduce(
    (sum, c) => sum + (c.total_amount ?? 0),
    0,
  );
  const total_payments = payments.reduce((sum, p) => sum + (p.amount ?? 0), 0);
  const total_allocated = Object.values(allocMap).reduce(
    (sum, v) => sum + v,
    0,
  );
  const balance_due = Math.max(0, total_charges - total_allocated);

  res.json({
    client: {
      _id: client._id,
      first_name: client.first_name,
      last_name: client.last_name,
      email: client.email,
    },
    charges: annotatedCharges,
    payments,
    summary: {
      total_charges,
      total_payments,
      balance_due,
    },
  });
});

export {
  getPortalClientProfile,
  updatePortalClientProfile,
  getPortalPatients,
  getPortalPatientById,
  getPortalAppointments,
  getPortalVaccinations,
  getPortalVisits,
  getPortalPrescriptions,
  getPortalLabOrders,
  getPortalServiceItems,
  getPortalDiagnoses,
  getPortalVisitSummaryPDF,
  getPortalStatement,
};

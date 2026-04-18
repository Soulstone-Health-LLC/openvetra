import asyncHandler from "express-async-handler";
import Patient from "../models/patientModel.js";
import Appointment from "../models/appointmentModel.js";
import Vaccination from "../models/vaccinationModel.js";
import Visit from "../models/visitModel.js";

// ─── GET /api/v1/dashboard/stats ─────────────────────────────────────────────
// Returns aggregate stat counts and today's appointment list in a single
// request, replacing the four unbounded getAll() calls the dashboard used to
// make.  All counts use countDocuments() so MongoDB can satisfy them from the
// indexes added to each model without loading any documents into memory.

export const getDashboardStats = asyncHandler(async (_req, res) => {
  const now = new Date();

  // Today's date range (local midnight → 23:59:59.999)
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  // 30-day vaccination due window
  const in30 = new Date(now);
  in30.setDate(in30.getDate() + 30);

  // Run all counts in parallel — each uses an index
  const [
    activePatients,
    todayAppointments,
    vaccinationsDue,
    openVisits,
    todayAppts,
  ] = await Promise.all([
    Patient.countDocuments({ is_active: true }),
    Appointment.countDocuments({
      scheduled_at: { $gte: todayStart, $lte: todayEnd },
      status: { $nin: ["cancelled", "no-show"] },
    }),
    Vaccination.countDocuments({
      due_date: { $exists: true, $ne: null, $lte: in30 },
    }),
    Visit.countDocuments({ status: { $ne: "signed-off" } }),

    // Today's appointment list with embedded patient name (limit 50)
    Appointment.aggregate([
      {
        $match: {
          scheduled_at: { $gte: todayStart, $lte: todayEnd },
        },
      },
      { $sort: { scheduled_at: 1 } },
      { $limit: 50 },
      {
        $lookup: {
          from: "patients",
          localField: "patient_id",
          foreignField: "_id",
          pipeline: [{ $project: { name: 1 } }],
          as: "patientArr",
        },
      },
      {
        $addFields: {
          patient: { $arrayElemAt: ["$patientArr", 0] },
        },
      },
      { $project: { patientArr: 0 } },
    ]),
  ]);

  res.json({
    stats: {
      activePatients,
      todayAppointments,
      vaccinationsDue,
      openVisits,
    },
    todayAppts,
  });
});

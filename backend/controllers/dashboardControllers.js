import asyncHandler from "express-async-handler";
import Patient from "../models/patientModel.js";
import Appointment from "../models/appointmentModel.js";
import Vaccination from "../models/vaccinationModel.js";
import Visit from "../models/visitModel.js";
import Charge from "../models/chargeModel.js";
import Payment from "../models/paymentModel.js";

// ─── timezone helper ──────────────────────────────────────────────────────────
// Returns the UTC Date object corresponding to 00:00:00.000 on the calendar
// date `isoDate` ("YYYY-MM-DD") in IANA timezone `tz`.
// Noon is used as the reference point to remain safe across DST transitions.
function tzMidnight(isoDate, tz) {
  const [y, mo, d] = isoDate.split("-").map(Number);
  const noonUTC = new Date(Date.UTC(y, mo - 1, d, 12, 0, 0, 0));
  const noonInTz = new Date(noonUTC.toLocaleString("en-US", { timeZone: tz }));
  const offsetMs = noonUTC.getTime() - noonInTz.getTime();
  return new Date(Date.UTC(y, mo - 1, d, 0, 0, 0, 0) + offsetMs);
}

// ─── GET /api/v1/dashboard/stats ─────────────────────────────────────────────
// Returns aggregate stat counts and today's appointment list in a single
// request, replacing the four unbounded getAll() calls the dashboard used to
// make.  All counts use countDocuments() so MongoDB can satisfy them from the
// indexes added to each model without loading any documents into memory.

export const getDashboardStats = asyncHandler(async (req, res) => {
  const now = new Date();

  // Resolve the client's IANA timezone; fall back to UTC if absent or invalid.
  let tz = "UTC";
  if (req.query.tz) {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: req.query.tz });
      tz = req.query.tz;
    } catch {
      // invalid timezone string — stay with UTC
    }
  }

  // Helper: returns a "YYYY-MM-DD" string for `date` in the resolved timezone.
  // en-CA locale consistently produces that format across all Node versions.
  const localDate = (date) =>
    date.toLocaleDateString("en-CA", { timeZone: tz });

  // Today's boundaries in the client's timezone.
  const todayStart = tzMidnight(localDate(now), tz);
  const tomorrowStart = tzMidnight(
    localDate(new Date(now.getTime() + 86_400_000)),
    tz,
  );
  const todayEnd = new Date(tomorrowStart.getTime() - 1);

  // 30-day vaccination due window (timezone-independent).
  const in30 = new Date(now.getTime() + 30 * 86_400_000);

  // First of the current month and last ms of the month in the client's timezone.
  const [nowY, nowMo] = localDate(now).split("-");
  const monthStart = tzMidnight(`${nowY}-${nowMo}-01`, tz);
  const nextMoNum = parseInt(nowMo, 10) + 1;
  const nextMoYear =
    nextMoNum > 12 ? parseInt(nowY, 10) + 1 : parseInt(nowY, 10);
  const nextMoMonth = nextMoNum > 12 ? 1 : nextMoNum;
  const monthEnd = new Date(
    tzMidnight(
      `${nextMoYear}-${String(nextMoMonth).padStart(2, "0")}-01`,
      tz,
    ).getTime() - 1,
  );

  // 14-day window for appointment trend chart (13 days back from today).
  const day14Start = tzMidnight(
    localDate(new Date(now.getTime() - 13 * 86_400_000)),
    tz,
  );

  // Run all counts in parallel — each uses an index
  const [
    activePatients,
    todayAppointments,
    vaccinationsDue,
    openVisits,
    newPatientsThisMonth,
    appointmentsRemaining,
    overdueVaccinations,
    visitsOpenedToday,
    cancelledOrNoShow,
    todayAppts,
    appointmentsByDay,
    appointmentsByType,
    paymentsByDay,
    revenueByCategory,
    chargesThisMonth,
    paymentsThisMonth,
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
    Patient.countDocuments({
      is_active: true,
      createdAt: { $gte: monthStart },
    }),
    Appointment.countDocuments({
      scheduled_at: { $gte: now, $lte: todayEnd },
      status: { $nin: ["cancelled", "no-show", "checked-out"] },
    }),
    Vaccination.countDocuments({
      due_date: { $exists: true, $ne: null, $lt: now },
      hidden_from_overdue: { $ne: true },
    }),
    Visit.countDocuments({
      status: "in-progress",
      visit_date: { $gte: todayStart, $lte: todayEnd },
    }),
    Appointment.countDocuments({
      scheduled_at: { $gte: todayStart, $lte: todayEnd },
      status: { $in: ["cancelled", "no-show"] },
    }),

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

    // Daily appointment counts for the last 14 days (trend area chart)
    Appointment.aggregate([
      {
        $match: {
          scheduled_at: { $gte: day14Start, $lte: todayEnd },
          status: { $nin: ["cancelled", "no-show"] },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$scheduled_at",
              timezone: tz,
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    // Appointment type breakdown for the current month (bar chart)
    Appointment.aggregate([
      {
        $match: {
          scheduled_at: { $gte: monthStart, $lte: monthEnd },
          status: { $nin: ["cancelled", "no-show"] },
        },
      },
      {
        $group: {
          _id: { $ifNull: ["$appointment_type", "other"] },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]),

    // Daily payment totals for the last 14 days (trend area chart)
    Payment.aggregate([
      {
        $match: {
          status: "recorded",
          payment_date: { $gte: day14Start, $lte: todayEnd },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$payment_date",
              timezone: tz,
            },
          },
          total: { $sum: "$amount" },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    // Revenue by service category for the current month (bar chart)
    Charge.aggregate([
      {
        $match: {
          status: "posted",
          posted_at: { $gte: monthStart, $lte: monthEnd },
        },
      },
      {
        $group: {
          _id: "$source_type",
          total: { $sum: "$total_amount" },
        },
      },
      { $sort: { total: -1 } },
    ]),

    // Total billed this month (single scalar for billed vs collected chart)
    Charge.aggregate([
      {
        $match: {
          status: "posted",
          posted_at: { $gte: monthStart, $lte: monthEnd },
        },
      },
      { $group: { _id: null, total: { $sum: "$total_amount" } } },
    ]),

    // Total collected (payments recorded) this month
    Payment.aggregate([
      {
        $match: {
          status: "recorded",
          payment_date: { $gte: monthStart, $lte: monthEnd },
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  res.json({
    stats: {
      activePatients,
      todayAppointments,
      vaccinationsDue,
      openVisits,
      newPatientsThisMonth,
      appointmentsRemaining,
      overdueVaccinations,
      visitsOpenedToday,
      cancelledOrNoShow,
    },
    todayAppts,
    appointmentsByDay,
    appointmentsByType,
    paymentsByDay,
    revenueByCategory,
    billingThisMonth: {
      chargesTotal: chargesThisMonth[0]?.total ?? 0,
      paymentsTotal: paymentsThisMonth[0]?.total ?? 0,
    },
  });
});

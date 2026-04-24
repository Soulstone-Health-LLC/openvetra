import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import * as dashboardApi from "../../api/dashboard.js";
import * as invoicesApi from "../../api/invoices.js";
import AppointmentFormModal from "../../components/appointments/AppointmentFormModal.jsx";
import LedgerSummaryCards from "../../components/common/LedgerSummaryCards.jsx";

// ─── helpers ──────────────────────────────────────────────────────────────────

const STATUS_BADGE = {
  scheduled: "secondary",
  confirmed: "info",
  "checked-in": "primary",
  "being-seen": "warning",
  "checked-out": "success",
  cancelled: "danger",
  "no-show": "dark",
};

const formatTime = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "—");

// Returns a YYYY-MM-DD key from a local Date (not UTC, matching the backend's
// timezone-aware $dateToString output).
const localKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Fills in missing days so the trend chart always has exactly `days` points.
const fillDays = (rawData, days = 14) => {
  const map = Object.fromEntries(rawData.map((d) => [d._id, d.count]));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (days - 1 - i));
    const key = localKey(d);
    const label = d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
    return { date: key, label, count: map[key] ?? 0 };
  });
};

// Same as fillDays but tracks dollar totals for payments trend chart.
const fillPaymentDays = (rawData, days = 14) => {
  const map = Object.fromEntries(rawData.map((d) => [d._id, d.total]));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (days - 1 - i));
    const key = localKey(d);
    const label = d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
    return { date: key, label, total: map[key] ?? 0 };
  });
};

const fmtCurrency = (v) => "$" + Math.round(v).toLocaleString();

const fmtK = (v) =>
  v >= 1000 ? "$" + (v / 1000).toFixed(1) + "k" : "$" + Math.round(v);

const SOURCE_TYPE_LABELS = {
  service_item: "Service",
  vaccination: "Vaccination",
  lab_result: "Lab",
  prescription: "Rx",
};
const formatSourceType = (s) => SOURCE_TYPE_LABELS[s] ?? capitalize(s);

// Shared Recharts theme constants — calibrated for panel-light (#f8f9fa) background
const CHART = {
  primary: "#6259ca",
  secondary: "#a89df5",
  primaryFill: "rgba(98,89,202,0.15)",
  secondaryFill: "rgba(168,157,245,0.15)",
  grid: "rgba(98,89,202,0.2)",
  tick: { fill: "rgba(42,42,69,0.55)", fontSize: 11 },
  tooltip: {
    contentStyle: {
      backgroundColor: "#ffffff",
      border: "1px solid rgba(98,89,202,0.3)",
      borderRadius: 8,
      color: "#2a2a45",
      fontSize: 13,
      fontWeight: 400,
    },
    cursor: { fill: "rgba(98,89,202,0.08)" },
    labelStyle: { color: "#2a2a45", fontWeight: 600 },
    itemStyle: { color: "#2a2a45", fontWeight: 400 },
  },
};

// ─── stat card ────────────────────────────────────────────────────────────────

const StatCard = ({
  icon,
  label,
  value,
  secondary,
  linkTo,
  color = "primary",
  loading,
}) => (
  <div className="col-sm-6 col-xl-3">
    <div className={`card border-${color} h-100`}>
      <div className="card-body">
        <div className="d-flex align-items-center gap-2 mb-2">
          <i
            className={`bi bi-${icon} fs-5 text-${color}`}
            aria-hidden="true"
          />
          <h6 className="mb-0 text-muted small text-uppercase fw-semibold">
            {label}
          </h6>
        </div>
        <div className="fs-3 fw-bold">
          {loading ? (
            <div className="placeholder-glow">
              <span className="placeholder col-6" />
            </div>
          ) : (
            (value ?? "—")
          )}
        </div>
        <div className="text-muted small mt-1">
          {loading ? (
            <div className="placeholder-glow">
              <span className="placeholder col-8" />
            </div>
          ) : (
            secondary
          )}
        </div>
      </div>
      {linkTo && (
        <div className="card-footer bg-transparent border-0 pt-0 pb-3 px-3">
          <Link to={linkTo} className={`btn btn-sm btn-outline-${color} w-100`}>
            View all <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  </div>
);

// ─── main page ────────────────────────────────────────────────────────────────

const DashboardPage = () => {
  const [stats, setStats] = useState({
    activePatients: null,
    todayAppointments: null,
    vaccinationsDue: null,
    openVisits: null,
    newPatientsThisMonth: null,
    appointmentsRemaining: null,
    overdueVaccinations: null,
    visitsOpenedToday: null,
    cancelledOrNoShow: null,
  });
  const [todayAppts, setTodayAppts] = useState([]);
  const [chartData, setChartData] = useState({
    appointmentsByDay: [],
    appointmentsByType: [],
    paymentsByDay: [],
    revenueByCategory: [],
    billingThisMonth: { chargesTotal: 0, paymentsTotal: 0 },
  });
  const [ledgerSummary, setLedgerSummary] = useState({
    unpostedSum: 0,
    outstandingSum: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editApptId, setEditApptId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const [res, ledgerRes] = await Promise.all([
          dashboardApi.getStats(
            Intl.DateTimeFormat().resolvedOptions().timeZone,
          ),
          invoicesApi.getLedgerSummary(),
        ]);
        if (cancelled) return;

        const {
          stats: s,
          todayAppts: appts,
          appointmentsByDay,
          appointmentsByType,
          paymentsByDay,
          revenueByCategory,
          billingThisMonth,
        } = res.data;
        setStats({
          activePatients: s.activePatients,
          todayAppointments: s.todayAppointments,
          vaccinationsDue: s.vaccinationsDue,
          openVisits: s.openVisits,
          newPatientsThisMonth: s.newPatientsThisMonth,
          appointmentsRemaining: s.appointmentsRemaining,
          overdueVaccinations: s.overdueVaccinations,
          visitsOpenedToday: s.visitsOpenedToday,
          cancelledOrNoShow: s.cancelledOrNoShow,
        });
        setTodayAppts(appts ?? []);
        setChartData({
          appointmentsByDay: appointmentsByDay ?? [],
          appointmentsByType: appointmentsByType ?? [],
          paymentsByDay: paymentsByDay ?? [],
          revenueByCategory: revenueByCategory ?? [],
          billingThisMonth: billingThisMonth ?? {
            chargesTotal: 0,
            paymentsTotal: 0,
          },
        });
        setLedgerSummary({
          unpostedSum: ledgerRes.data.unposted_sum ?? 0,
          outstandingSum: ledgerRes.data.outstanding_charges_sum ?? 0,
        });
      } catch {
        if (!cancelled) setError("Failed to load dashboard data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const apptTrendData = fillDays(chartData.appointmentsByDay);
  const apptTypeData = chartData.appointmentsByType.map((d) => ({
    type: capitalize(d._id),
    count: d.count,
  }));
  const paymentTrendData = fillPaymentDays(chartData.paymentsByDay);
  const revenueByCategoryData = chartData.revenueByCategory.map((d) => ({
    category: formatSourceType(d._id),
    total: d.total,
  }));
  const billingComparisonData = [
    {
      label: "This Month",
      Billed: chartData.billingThisMonth.chargesTotal,
      Collected: chartData.billingThisMonth.paymentsTotal,
    },
  ];
  const billingPipelineData = [
    { label: "Outstanding", amount: ledgerSummary.outstandingSum },
    { label: "Unposted", amount: ledgerSummary.unpostedSum },
  ];

  return (
    <div>
      <h1 className="h3 mb-4">Dashboard</h1>

      {/* ── error ─────────────────────────────────────────────── */}
      {error && (
        <div className="alert alert-danger" role="alert">
          <i
            className="bi bi-exclamation-triangle-fill me-2"
            aria-hidden="true"
          />
          {error}
        </div>
      )}

      {/* ── summary cards ─────────────────────────────────────── */}
      <div className="row g-3 mb-4">
        <StatCard
          icon="heart-pulse-fill"
          label="Active Patients"
          value={stats.activePatients}
          secondary={`${stats.newPatientsThisMonth ?? 0} new this month`}
          loading={loading}
        />
        <StatCard
          icon="calendar-check-fill"
          label="Today's Appointments"
          value={stats.todayAppointments}
          secondary={`${stats.cancelledOrNoShow ?? 0} cancelled or no-show`}
          color="primary"
          loading={loading}
        />
        <StatCard
          icon="shield-plus"
          label="Vaccinations Due (30 days)"
          value={stats.vaccinationsDue}
          secondary={`${stats.overdueVaccinations ?? 0} already overdue`}
          color="primary"
          loading={loading}
        />
        <StatCard
          icon="clipboard2-pulse-fill"
          label="Open Visits"
          value={stats.openVisits}
          secondary={`${stats.visitsOpenedToday ?? 0} in progress today`}
          color="primary"
          loading={loading}
        />
      </div>

      {/* ── charts ────────────────────────────────────────────── */}
      <div className="row g-3 mb-4">
        {/* Area chart — 14-day appointment trend */}
        <div className="col-12 col-lg-7">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="mb-3 text-muted small text-uppercase fw-semibold">
                <i
                  className="bi bi-graph-up me-2 text-primary"
                  aria-hidden="true"
                />
                Appointments — Last 14 Days
              </h6>
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart
                  data={apptTrendData}
                  margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="apptGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor={CHART.primary}
                        stopOpacity={0.35}
                      />
                      <stop
                        offset="95%"
                        stopColor={CHART.primary}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={CHART.grid}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={CHART.tick}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={CHART.tick}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={CHART.tooltip.contentStyle}
                    labelStyle={CHART.tooltip.labelStyle}
                    itemStyle={CHART.tooltip.itemStyle}
                    cursor={CHART.tooltip.cursor}
                    formatter={(v) => [v, "Appointments"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke={CHART.primary}
                    strokeWidth={2}
                    fill="url(#apptGradient)"
                    dot={false}
                    activeDot={{ r: 4, fill: CHART.primary }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Bar chart — appointment types this month */}
        <div className="col-12 col-lg-5">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="mb-3 text-muted small text-uppercase fw-semibold">
                <i
                  className="bi bi-bar-chart-horizontal me-2 text-primary"
                  aria-hidden="true"
                />
                Appointment Types — This Month
              </h6>
              {apptTypeData.length === 0 && !loading ? (
                <p className="text-muted small text-center py-4 mb-0">
                  No data yet this month.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart
                    data={apptTypeData}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={CHART.grid}
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={CHART.tick}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="type"
                      tick={CHART.tick}
                      axisLine={false}
                      tickLine={false}
                      width={72}
                    />
                    <Tooltip
                      contentStyle={CHART.tooltip.contentStyle}
                      labelStyle={CHART.tooltip.labelStyle}
                      itemStyle={CHART.tooltip.itemStyle}
                      cursor={CHART.tooltip.cursor}
                      formatter={(v) => [v, "Appointments"]}
                    />
                    <Bar
                      dataKey="count"
                      fill={CHART.primary}
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── today's appointments ───────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-header d-flex align-items-center justify-content-between gap-2">
          <span className="fw-semibold">
            <i className="bi bi-calendar-day me-2" aria-hidden="true" />
            Today's Schedule
          </span>
          <Link to="/admin/appointments" className="btn btn-link">
            Full Calendar{" "}
            <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
          </Link>
        </div>
        <div className="card-body p-0">
          {loading ? (
            <div className="p-4 text-center text-white-50">
              <div
                className="spinner-border spinner-border-sm me-2"
                role="status"
              >
                <span className="visually-hidden">Loading</span>
              </div>
              Loading…
            </div>
          ) : todayAppts.length === 0 ? (
            <p className="p-4 mb-0 text-white-50 text-center">
              No appointments scheduled for today.
            </p>
          ) : (
            <div className="table-responsive">
              <table
                className="table table-hover mb-0 align-middle"
                aria-label="Today's appointments"
              >
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Patient</th>
                    <th scope="col">Type</th>
                    <th scope="col">Reason</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {todayAppts.map((appt) => {
                    const patient = appt.patient;
                    return (
                      <tr key={appt._id}>
                        <td className="text-nowrap">
                          <button
                            type="button"
                            className="btn btn-link p-0 text-decoration-none"
                            onClick={() => setEditApptId(appt._id)}
                          >
                            {formatTime(appt.scheduled_at)}
                          </button>
                        </td>
                        <td>
                          {patient ? (
                            <Link
                              to={`/admin/patients/${patient._id}`}
                              className="btn-link fw-medium"
                            >
                              {patient.name}
                            </Link>
                          ) : (
                            <span className="text-white-50">—</span>
                          )}
                        </td>
                        <td>{capitalize(appt.appointment_type)}</td>
                        <td className="text-truncate" style={{ maxWidth: 200 }}>
                          {appt.reason || "—"}
                        </td>
                        <td>{capitalize(appt.status)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      <AppointmentFormModal
        show={!!editApptId}
        appointmentId={editApptId}
        onClose={() => setEditApptId(null)}
        onSaved={() => setEditApptId(null)}
        onDeleted={() => setEditApptId(null)}
      />

      {/* ── ledger summary cards ───────────────────────────────── */}
      <LedgerSummaryCards showLinks={false} />

      {/* ── ledger charts row A ────────────────────────────────── */}
      <div className="row g-3 mb-4">
        {/* Area chart — payments received last 14 days */}
        <div className="col-12 col-lg-7">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="mb-3 text-muted small text-uppercase fw-semibold">
                <i
                  className="bi bi-cash-stack me-2 text-primary"
                  aria-hidden="true"
                />
                Payments Received — Last 14 Days
              </h6>
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart
                  data={paymentTrendData}
                  margin={{ top: 4, right: 8, left: 8, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="payGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor={CHART.secondary}
                        stopOpacity={0.35}
                      />
                      <stop
                        offset="95%"
                        stopColor={CHART.secondary}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={CHART.grid}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={CHART.tick}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={CHART.tick}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={fmtK}
                    width={52}
                  />
                  <Tooltip
                    contentStyle={CHART.tooltip.contentStyle}
                    labelStyle={CHART.tooltip.labelStyle}
                    itemStyle={CHART.tooltip.itemStyle}
                    cursor={CHART.tooltip.cursor}
                    formatter={(v) => [fmtCurrency(v), "Received"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke={CHART.secondary}
                    strokeWidth={2}
                    fill="url(#payGradient)"
                    dot={false}
                    activeDot={{ r: 4, fill: CHART.secondary }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Bar chart — revenue by service category this month */}
        <div className="col-12 col-lg-5">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="mb-3 text-muted small text-uppercase fw-semibold">
                <i
                  className="bi bi-bar-chart-horizontal me-2 text-primary"
                  aria-hidden="true"
                />
                Revenue by Category — This Month
              </h6>
              {revenueByCategoryData.length === 0 && !loading ? (
                <p className="text-muted small text-center py-4 mb-0">
                  No data yet this month.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart
                    data={revenueByCategoryData}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={CHART.grid}
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={CHART.tick}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={fmtK}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      tick={CHART.tick}
                      axisLine={false}
                      tickLine={false}
                      width={80}
                    />
                    <Tooltip
                      contentStyle={CHART.tooltip.contentStyle}
                      labelStyle={CHART.tooltip.labelStyle}
                      itemStyle={CHART.tooltip.itemStyle}
                      cursor={CHART.tooltip.cursor}
                      formatter={(v) => [fmtCurrency(v), "Revenue"]}
                    />
                    <Bar
                      dataKey="total"
                      fill={CHART.primary}
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── ledger charts row B ────────────────────────────────── */}
      <div className="row g-3 mb-4">
        {/* Grouped bar — billed vs collected this month */}
        <div className="col-12 col-md-6">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="mb-3 text-muted small text-uppercase fw-semibold">
                <i
                  className="bi bi-bar-chart-line me-2 text-primary"
                  aria-hidden="true"
                />
                Billed vs. Collected — This Month
              </h6>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart
                  data={billingComparisonData}
                  margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                  barCategoryGap="40%"
                  barGap={4}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={CHART.grid}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={CHART.tick}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={CHART.tick}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={fmtK}
                    width={52}
                  />
                  <Tooltip
                    contentStyle={CHART.tooltip.contentStyle}
                    labelStyle={CHART.tooltip.labelStyle}
                    itemStyle={CHART.tooltip.itemStyle}
                    cursor={CHART.tooltip.cursor}
                    formatter={(v) => fmtCurrency(v)}
                  />
                  <Legend
                    wrapperStyle={{
                      fontSize: 11,
                      color: "rgba(42,42,69,0.65)",
                      paddingTop: 8,
                    }}
                  />
                  <Bar
                    dataKey="Billed"
                    fill={CHART.primary}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Collected"
                    fill={CHART.secondary}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Horizontal bar — billing pipeline (unposted + outstanding) */}
        <div className="col-12 col-md-6">
          <div className="card h-100">
            <div className="card-body">
              <h6 className="mb-3 text-muted small text-uppercase fw-semibold">
                <i
                  className="bi bi-funnel me-2 text-primary"
                  aria-hidden="true"
                />
                Billing Pipeline
              </h6>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart
                  data={billingPipelineData}
                  layout="vertical"
                  margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={CHART.grid}
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tick={CHART.tick}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={fmtK}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    tick={CHART.tick}
                    axisLine={false}
                    tickLine={false}
                    width={88}
                  />
                  <Tooltip
                    contentStyle={CHART.tooltip.contentStyle}
                    labelStyle={CHART.tooltip.labelStyle}
                    itemStyle={CHART.tooltip.itemStyle}
                    cursor={CHART.tooltip.cursor}
                    formatter={(v) => [fmtCurrency(v), "Amount"]}
                  />
                  <Bar
                    dataKey="amount"
                    fill={CHART.secondary}
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;

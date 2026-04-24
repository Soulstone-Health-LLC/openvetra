import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import * as dashboardApi from "../../api/dashboard.js";
import AppointmentFormModal from "../../components/appointments/AppointmentFormModal.jsx";

// ─── helpers ──────────────────────────────────────────────────────────────────

const STATUS_BADGE = {
  scheduled: "secondary",
  confirmed: "info",
  "checked-in": "primary",
  "in-progress": "warning",
  completed: "success",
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

// ─── stat card ────────────────────────────────────────────────────────────────

const StatCard = ({
  icon,
  label,
  value,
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
  });
  const [todayAppts, setTodayAppts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editApptId, setEditApptId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await dashboardApi.getStats();
        if (cancelled) return;

        const { stats: s, todayAppts: appts } = res.data;
        setStats({
          activePatients: s.activePatients,
          todayAppointments: s.todayAppointments,
          vaccinationsDue: s.vaccinationsDue,
          openVisits: s.openVisits,
        });
        setTodayAppts(appts ?? []);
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

  return (
    <div>
      <h1 className="h3 mb-4">Dashboard</h1>

      {/* ── summary cards ─────────────────────────────────────── */}
      <div className="row g-3 mb-4">
        <StatCard
          icon="heart-pulse-fill"
          label="Active Patients"
          value={stats.activePatients}
          loading={loading}
        />
        <StatCard
          icon="calendar-check-fill"
          label="Today's Appointments"
          value={stats.todayAppointments}
          color="primary"
          loading={loading}
        />
        <StatCard
          icon="shield-plus"
          label="Vaccinations Due (30 days)"
          value={stats.vaccinationsDue}
          color="primary"
          loading={loading}
        />
        <StatCard
          icon="clipboard2-pulse-fill"
          label="Open Visits"
          value={stats.openVisits}
          color="primary"
          loading={loading}
        />
      </div>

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

      {/* ── today's appointments ───────────────────────────────── */}
      <div className="card">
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
    </div>
  );
};

export default DashboardPage;

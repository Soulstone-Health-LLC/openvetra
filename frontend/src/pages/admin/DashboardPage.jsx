import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import * as appointmentsApi from "../../api/appointments.js";
import * as patientsApi from "../../api/patients.js";
import * as vaccinationsApi from "../../api/vaccinations.js";
import * as visitsApi from "../../api/visits.js";

// ─── helpers ──────────────────────────────────────────────────────────────────

const todayRange = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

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
    <div className="card h-100">
      <div className="card-body d-flex align-items-center gap-3 py-3">
        <div
          className={`rounded-circle d-flex align-items-center justify-content-center flex-shrink-0`}
          style={{
            width: 48,
            height: 48,
            background: `rgba(var(--bs-${color}-rgb), 0.15)`,
          }}
          aria-hidden="true"
        >
          <i
            className={`bi ${icon} fs-5`}
            style={{ color: `var(--bs-${color})` }}
          />
        </div>
        <div className="min-w-0">
          <div className="small text-white-50">{label}</div>
          {loading ? (
            <div className="placeholder-glow">
              <span className="placeholder col-4" />
            </div>
          ) : (
            <div className="fs-4 fw-semibold lh-1">{value ?? "—"}</div>
          )}
        </div>
      </div>
      {linkTo && (
        <div className="card-footer border-top-0 pt-0 pb-2 px-3">
          <Link
            to={linkTo}
            className="small text-decoration-none"
            style={{ color: `var(--bs-${color})` }}
          >
            View all <i className="bi bi-arrow-right" aria-hidden="true" />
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
  const [patientMap, setPatientMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const [apptRes, patientRes, vaccRes, visitRes] = await Promise.all([
          appointmentsApi.getAll(),
          patientsApi.getAll(),
          vaccinationsApi.getAll(),
          visitsApi.getAll(),
        ]);

        if (cancelled) return;

        const { start, end } = todayRange();
        const in30 = new Date();
        in30.setDate(in30.getDate() + 30);

        const allAppts = apptRes.data ?? [];
        const allPatients = patientRes.data ?? [];
        const allVacc = vaccRes.data ?? [];
        const allVisits = visitRes.data ?? [];

        // Build patient lookup map
        const pMap = {};
        allPatients.forEach((p) => {
          pMap[p._id] = p;
        });

        // Today's appointments (excluding cancelled/no-show for the list)
        const todayAll = allAppts.filter((a) => {
          const d = new Date(a.scheduled_at);
          return d >= start && d <= end;
        });

        // Active (non-cancelled) appointments today for the count
        const todayActive = todayAll.filter(
          (a) => a.status !== "cancelled" && a.status !== "no-show",
        );

        // Vaccinations overdue or due within 30 days (with a due_date set)
        const vaccDue = allVacc.filter((v) => {
          if (!v.due_date) return false;
          const d = new Date(v.due_date);
          return d <= in30;
        });

        // Open visits (status !== 'signed-off')
        const openVisits = allVisits.filter((v) => v.status !== "signed-off");

        setStats({
          activePatients: allPatients.filter((p) => p.is_active !== false)
            .length,
          todayAppointments: todayActive.length,
          vaccinationsDue: vaccDue.length,
          openVisits: openVisits.length,
        });

        // Sort today's list by scheduled_at
        setTodayAppts(
          todayAll.sort(
            (a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at),
          ),
        );
        setPatientMap(pMap);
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
          icon="bi-heart-pulse-fill"
          label="Active Patients"
          value={stats.activePatients}
          linkTo="/admin/patients"
          loading={loading}
        />
        <StatCard
          icon="bi-calendar-check-fill"
          label="Today's Appointments"
          value={stats.todayAppointments}
          linkTo="/admin/appointments"
          color="info"
          loading={loading}
        />
        <StatCard
          icon="bi-shield-plus"
          label="Vaccinations Due (30 days)"
          value={stats.vaccinationsDue}
          linkTo="/admin/vaccinations"
          color="warning"
          loading={loading}
        />
        <StatCard
          icon="bi-clipboard2-pulse-fill"
          label="Open Visits"
          value={stats.openVisits}
          linkTo="/admin/visits"
          color="danger"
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
                    const patient = patientMap[appt.patient_id];
                    return (
                      <tr key={appt._id}>
                        <td className="text-nowrap">
                          {formatTime(appt.scheduled_at)}
                        </td>
                        <td>
                          {patient ? (
                            <Link
                              to={`/admin/patients/${patient._id}`}
                              className="text-decoration-none fw-medium"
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
                        <td>
                          <span
                            className={`badge bg-${STATUS_BADGE[appt.status] ?? "secondary"}`}
                          >
                            {appt.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;

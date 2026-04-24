import { useState, useEffect, useMemo, useRef } from "react";
import * as appointmentsApi from "../../../api/appointments.js";
import * as visitsApi from "../../../api/visits.js";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";
import VisitAppointmentCard from "../../../components/visits/VisitAppointmentCard.jsx";
import PatientDetailPanel from "../../../components/visits/PatientDetailPanel.jsx";
import AppointmentFormModal from "../../../components/appointments/AppointmentFormModal.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const LS_KEY = "openvetra.visits.prefs";

const STATUS_COLORS = {
  scheduled: "#0d6efd",
  confirmed: "#0dcaf0",
  "checked-in": "#ffc107",
  "being-seen": "#fd7e14",
  "checked-out": "#198754",
  cancelled: "#6c757d",
  "no-show": "#dc3545",
};

const DARK_TEXT_STATUSES = new Set(["checked-in", "confirmed"]);

const APPOINTMENT_STATUS_LABELS = {
  scheduled: "Scheduled",
  confirmed: "Confirmed",
  "checked-in": "Checked In",
  "being-seen": "Being Seen",
  "checked-out": "Checked Out",
  cancelled: "Cancelled",
  "no-show": "No Show",
};

const VISIT_STATUS_LABELS = {
  "in-progress": "In Progress",
  "signed-off": "Signed Off",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const toDateString = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatDisplayDate = (date) =>
  date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const isToday = (date) => toDateString(date) === toDateString(new Date());

const loadPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? "{}");
  } catch {
    return {};
  }
};

// ─── stat card ─────────────────────────────────────────────────────────────────

const StatCard = ({ icon, label, value, color = "primary", loading }) => (
  <div className="col-6 col-xl-3">
    <div className="card h-100">
      <div className="card-body d-flex align-items-center gap-3 py-3">
        <div
          className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
          style={{
            width: 44,
            height: 44,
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
            <div className="fs-4 fw-semibold lh-1">{value ?? 0}</div>
          )}
        </div>
      </div>
    </div>
  </div>
);

// ─── main page ────────────────────────────────────────────────────────────────

const VisitsPage = () => {
  // ── persistent prefs ───────────────────────────────────────────────────────
  const prefs = loadPrefs();

  // ── date state ─────────────────────────────────────────────────────────────
  const [selectedDate, setSelectedDate] = useState(() => new Date());

  // ── filter state ───────────────────────────────────────────────────────────
  const [providerFilter, setProviderFilter] = useState(() =>
    Array.isArray(prefs.providers) ? prefs.providers : [],
  );
  const [locationFilter, setLocationFilter] = useState(() =>
    Array.isArray(prefs.locations) ? prefs.locations : [],
  );
  const [appointmentStatusFilter, setAppointmentStatusFilter] = useState(() =>
    Array.isArray(prefs.appointmentStatuses) ? prefs.appointmentStatuses : [],
  );
  const [visitStatusFilter, setVisitStatusFilter] = useState(() =>
    Array.isArray(prefs.visitStatuses) ? prefs.visitStatuses : [],
  );
  const [showCancelled, setShowCancelled] = useState(
    () => prefs.showCancelled ?? false,
  );
  const [showNoShow, setShowNoShow] = useState(() => prefs.showNoShow ?? false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // ── data ───────────────────────────────────────────────────────────────────
  const [appointments, setAppointments] = useState([]);
  const [visits, setVisits] = useState([]);
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ── selection ──────────────────────────────────────────────────────────────
  const [selectedAppointmentId, setSelectedAppointmentId] = useState(null);
  const panelRef = useRef(null);

  // ── appointment edit modal ───────────────────────────────────────────────
  const [apptEditModal, setApptEditModal] = useState({ open: false, id: null });

  // ── persist prefs ──────────────────────────────────────────────────────────
  useEffect(() => {
    try {
      localStorage.setItem(
        LS_KEY,
        JSON.stringify({
          providers: providerFilter,
          locations: locationFilter,
          appointmentStatuses: appointmentStatusFilter,
          visitStatuses: visitStatusFilter,
          showCancelled,
          showNoShow,
        }),
      );
    } catch {
      /* storage unavailable */
    }
  }, [
    providerFilter,
    locationFilter,
    appointmentStatusFilter,
    visitStatusFilter,
    showCancelled,
    showNoShow,
  ]);

  // ── load lookup data (once on mount) ───────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      patientsApi.getAll({ limit: 2000 }),
      clientsApi.getAll({ limit: 2000 }),
      locationsApi.getAll(),
      usersApi.getAll(),
      personsApi.getAll(),
    ])
      .then(([patRes, cliRes, locRes, userRes, perRes]) => {
        if (cancelled) return;
        setPatients(patRes.data.data ?? []);
        setClients(cliRes.data.data ?? []);
        setLocations(locRes.data ?? []);
        setUsers(userRes.data ?? []);
        setPersons(perRes.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load lookup data.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // ── load appointments + visits for chosen date + filters ──────────────────
  useEffect(() => {
    let cancelled = false;

    // Build UTC-aware boundaries for the selected local calendar day.
    // visit_date is stored as new Date().toISOString() (UTC). For users in
    // UTC- timezones a visit created in the evening has a UTC timestamp that
    // falls on the *next* calendar day, so a plain YYYY-MM-DD UTC filter
    // would miss it.  Sending local-midnight → local-end-of-day in UTC
    // keeps the filter aligned with the user's local date.
    const dayStart = new Date(selectedDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(selectedDate);
    dayEnd.setHours(23, 59, 59, 999);
    const startISO = dayStart.toISOString();
    const endISO = dayEnd.toISOString();

    const apptParams = { start: startISO, end: endISO };
    if (providerFilter.length > 0)
      apptParams.provider_id = providerFilter.join(",");
    if (locationFilter.length > 0)
      apptParams.location_id = locationFilter.join(",");

    Promise.all([
      appointmentsApi.getAll(apptParams),
      visitsApi.getAll({ start: startISO, end: endISO }),
    ])
      .then(([apptRes, visitRes]) => {
        if (cancelled) return;
        setAppointments(
          [...(apptRes.data ?? [])].sort(
            (a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at),
          ),
        );
        setVisits(visitRes.data ?? []);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load appointments.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDate, providerFilter, locationFilter]);

  // ── lookup maps ────────────────────────────────────────────────────────────
  const patientMap = useMemo(
    () => Object.fromEntries(patients.map((p) => [p._id, p])),
    [patients],
  );
  const clientMap = useMemo(
    () => Object.fromEntries(clients.map((c) => [c._id, c])),
    [clients],
  );
  const locationMap = useMemo(
    () => Object.fromEntries(locations.map((l) => [l._id, l])),
    [locations],
  );
  const userMap = useMemo(
    () => Object.fromEntries(users.map((u) => [u._id, u])),
    [users],
  );
  const personByUserId = useMemo(
    () => new Map(persons.map((p) => [String(p.user_id), p])),
    [persons],
  );

  // visitMap: appointment_id → visit (for cross-referencing)
  const visitMap = useMemo(() => {
    const m = new Map();
    visits.forEach((v) => {
      if (v.appointment_id) m.set(String(v.appointment_id), v);
    });
    return m;
  }, [visits]);

  // display list: appointments sorted by scheduled time, filtered by status
  const displayList = useMemo(() => {
    const toMs = (iso) => {
      if (!iso) return Infinity;
      const ms = new Date(iso).getTime();
      return isNaN(ms) ? Infinity : ms;
    };
    return [...appointments]
      .filter((a) => {
        if (a.status === "cancelled" && !showCancelled) return false;
        if (a.status === "no-show" && !showNoShow) return false;
        if (
          appointmentStatusFilter.length > 0 &&
          !appointmentStatusFilter.includes(a.status)
        )
          return false;
        if (visitStatusFilter.length > 0) {
          const v = visitMap.get(String(a._id));
          if (!v || !visitStatusFilter.includes(v.status)) return false;
        }
        return true;
      })
      .map((a) => ({
        id: a._id,
        time: toMs(a.scheduled_at),
        createdAt: toMs(a.createdAt),
        item: a,
      }))
      .sort((a, b) => a.time - b.time || a.createdAt - b.createdAt);
  }, [
    appointments,
    appointmentStatusFilter,
    visitStatusFilter,
    visitMap,
    showCancelled,
    showNoShow,
  ]);

  // ── stats (derived) ────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    let scheduled = 0,
      inClinic = 0,
      openVisits = 0,
      completed = 0;
    for (const a of appointments) {
      if (["scheduled", "confirmed"].includes(a.status)) scheduled++;
      else if (["checked-in", "being-seen"].includes(a.status)) inClinic++;
      else if (a.status === "checked-out") completed++;
    }
    for (const v of visits) {
      if (v.status === "in-progress") openVisits++;
    }
    return { scheduled, inClinic, openVisits, completed };
  }, [appointments, visits]);

  // ── selected appointment ─────────────────────────────────────────────────
  const selectedAppointment = useMemo(
    () => appointments.find((a) => a._id === selectedAppointmentId) ?? null,
    [appointments, selectedAppointmentId],
  );

  const selectedVisit = selectedAppointmentId
    ? (visitMap.get(String(selectedAppointmentId)) ?? null)
    : null;

  const selectedPatient = selectedAppointment
    ? (selectedAppointment.patient ??
      patientMap[selectedAppointment.patient_id] ??
      null)
    : null;

  const selectedClient = selectedPatient
    ? (clientMap[selectedPatient.client_id] ??
      clientMap[selectedAppointment?.client_id] ??
      null)
    : null;

  // ── provider display name helper ───────────────────────────────────────────
  const getProviderName = (userId) => {
    if (!userId) return null;
    const person = personByUserId.get(String(userId));
    if (person) return person.display_name ?? person.full_name;
    return userMap[userId]?.email ?? null;
  };

  // ── date navigation ────────────────────────────────────────────────────────
  const goToPrevDay = () =>
    setSelectedDate((d) => {
      const nd = new Date(d);
      nd.setDate(d.getDate() - 1);
      return nd;
    });
  const goToNextDay = () =>
    setSelectedDate((d) => {
      const nd = new Date(d);
      nd.setDate(d.getDate() + 1);
      return nd;
    });
  const goToToday = () => setSelectedDate(new Date());

  // ── filter toggles ─────────────────────────────────────────────────────────
  const toggleProvider = (id) => {
    setProviderFilter((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
    setSelectedAppointmentId(null);
  };
  const toggleLocation = (id) => {
    setLocationFilter((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
    setSelectedAppointmentId(null);
  };
  const toggleAppointmentStatus = (status) => {
    setAppointmentStatusFilter((prev) =>
      prev.includes(status)
        ? prev.filter((x) => x !== status)
        : [...prev, status],
    );
    setSelectedAppointmentId(null);
  };
  const toggleVisitStatus = (status) => {
    setVisitStatusFilter((prev) =>
      prev.includes(status)
        ? prev.filter((x) => x !== status)
        : [...prev, status],
    );
    setSelectedAppointmentId(null);
  };
  const clearAllFilters = () => {
    setProviderFilter([]);
    setLocationFilter([]);
    setAppointmentStatusFilter([]);
    setVisitStatusFilter([]);
    setShowCancelled(false);
    setShowNoShow(false);
  };

  const activeFilterCount =
    providerFilter.length +
    locationFilter.length +
    appointmentStatusFilter.length +
    visitStatusFilter.length +
    (showCancelled ? 1 : 0) +
    (showNoShow ? 1 : 0);

  // ── card callbacks ─────────────────────────────────────────────────────────
  const handleStatusChange = (updatedAppt) => {
    setAppointments((prev) =>
      prev.map((a) => (a._id === updatedAppt._id ? updatedAppt : a)),
    );
  };

  const scrollPanelIntoView = () => {
    if (window.innerWidth < 992 && panelRef.current) {
      setTimeout(
        () =>
          panelRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          }),
        50,
      );
    }
  };

  const handleSelectAppointment = (apptId) => {
    setSelectedAppointmentId((prev) => (prev === apptId ? prev : apptId));
    scrollPanelIntoView();
  };

  // ── date picker input (hidden, triggered by clicking the date display) ─────
  const dateInputRef = useRef(null);

  // ── clinical staff list for provider filter ────────────────────────────────
  const clinicalProviders = useMemo(
    () =>
      users.filter((u) => {
        const p = personByUserId.get(String(u._id));
        return p && ["veterinarian", "vet tech"].includes(p.staff_role);
      }),
    [users, personByUserId],
  );

  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 0,
      }}
    >
      {/* ── page header ─────────────────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-3 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Visits</h1>

        {/* date navigator */}
        <div className="d-flex align-items-center gap-1">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={goToPrevDay}
            aria-label="Previous day"
          >
            <i className="bi bi-chevron-left" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`btn btn-sm ${isToday(selectedDate) ? "btn-secondary" : "btn-outline-secondary"}`}
            onClick={goToToday}
          >
            Today
          </button>
          {/* clicking the date title opens a native date picker */}
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary fw-semibold"
            style={{ minWidth: 180 }}
            onClick={() =>
              dateInputRef.current?.showPicker?.() ??
              dateInputRef.current?.click()
            }
            aria-label="Pick a date"
          >
            {formatDisplayDate(selectedDate)}
          </button>
          <input
            ref={dateInputRef}
            type="date"
            className="visually-hidden"
            aria-hidden="true"
            value={toDateString(selectedDate)}
            onChange={(e) => {
              if (e.target.value) {
                setSelectedDate(new Date(e.target.value + "T00:00:00"));
              }
            }}
          />
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={goToNextDay}
            aria-label="Next day"
          >
            <i className="bi bi-chevron-right" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ── filter toolbar ───────────────────────────────────────────────── */}
      <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
        <button
          type="button"
          className={`btn btn-sm ${activeFilterCount > 0 ? "btn-primary" : "btn-outline-secondary"}`}
          onClick={() => setFiltersOpen(true)}
        >
          <i className="bi bi-funnel me-1" aria-hidden="true" />
          Filters
          {activeFilterCount > 0 && (
            <span
              className="badge rounded-pill ms-1"
              style={{ backgroundColor: "rgba(255,255,255,0.25)" }}
            >
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* active provider chips */}
        {providerFilter.map((id) => {
          const person = personByUserId.get(String(id));
          const label =
            person?.display_name ??
            person?.full_name ??
            userMap[id]?.email ??
            id;
          return (
            <button
              key={id}
              type="button"
              className="btn btn-sm btn-secondary d-flex align-items-center gap-1"
              style={{ paddingTop: "0.15rem", paddingBottom: "0.15rem" }}
              onClick={() => toggleProvider(id)}
              aria-label={`Remove scheduled provider ${label} filter`}
            >
              Scheduled: {label}
              <i className="bi bi-x" aria-hidden="true" />
            </button>
          );
        })}

        {/* active location chips */}
        {locationFilter.map((id) => (
          <button
            key={id}
            type="button"
            className="btn btn-sm btn-secondary d-flex align-items-center gap-1"
            style={{ paddingTop: "0.15rem", paddingBottom: "0.15rem" }}
            onClick={() => toggleLocation(id)}
            aria-label={`Remove ${locationMap[id]?.name ?? id} filter`}
          >
            {locationMap[id]?.name ?? id}
            <i className="bi bi-x" aria-hidden="true" />
          </button>
        ))}

        {/* active appointment status chips */}
        {appointmentStatusFilter.map((s) => (
          <button
            key={`appt-${s}`}
            type="button"
            className="btn btn-sm btn-secondary d-flex align-items-center gap-1"
            style={{ paddingTop: "0.15rem", paddingBottom: "0.15rem" }}
            onClick={() => toggleAppointmentStatus(s)}
            aria-label={`Remove ${APPOINTMENT_STATUS_LABELS[s] ?? s} appointment filter`}
          >
            Appt: {APPOINTMENT_STATUS_LABELS[s] ?? s}
            <i className="bi bi-x" aria-hidden="true" />
          </button>
        ))}

        {/* active visit status chips */}
        {visitStatusFilter.map((s) => (
          <button
            key={`visit-${s}`}
            type="button"
            className="btn btn-sm btn-secondary d-flex align-items-center gap-1"
            style={{ paddingTop: "0.15rem", paddingBottom: "0.15rem" }}
            onClick={() => toggleVisitStatus(s)}
            aria-label={`Remove ${VISIT_STATUS_LABELS[s] ?? s} visit filter`}
          >
            Visit: {VISIT_STATUS_LABELS[s] ?? s}
            <i className="bi bi-x" aria-hidden="true" />
          </button>
        ))}

        {showCancelled && (
          <button
            type="button"
            className="btn btn-sm btn-secondary d-flex align-items-center gap-1"
            style={{ paddingTop: "0.15rem", paddingBottom: "0.15rem" }}
            onClick={() => setShowCancelled(false)}
            aria-label="Hide cancelled appointments"
          >
            Show Cancelled
            <i className="bi bi-x" aria-hidden="true" />
          </button>
        )}
        {showNoShow && (
          <button
            type="button"
            className="btn btn-sm btn-secondary d-flex align-items-center gap-1"
            style={{ paddingTop: "0.15rem", paddingBottom: "0.15rem" }}
            onClick={() => setShowNoShow(false)}
            aria-label="Hide no-show appointments"
          >
            Show No-Show
            <i className="bi bi-x" aria-hidden="true" />
          </button>
        )}
        {activeFilterCount > 0 && (
          <button
            type="button"
            className="btn btn-sm btn-link text-secondary p-0"
            onClick={clearAllFilters}
          >
            Clear all
          </button>
        )}
      </div>

      {/* ── filter offcanvas ─────────────────────────────────────────────── */}
      {filtersOpen && (
        <div
          className="offcanvas-backdrop fade show"
          onClick={() => setFiltersOpen(false)}
          style={{ zIndex: 1044 }}
        />
      )}
      <div
        className={`offcanvas offcanvas-end${filtersOpen ? " show" : ""}`}
        style={{
          visibility: filtersOpen ? "visible" : "hidden",
          zIndex: 1045,
          backgroundColor: "#ffffff",
          color: "#2a2a45",
        }}
        tabIndex="-1"
        aria-labelledby="visits-filter-label"
      >
        <div
          className="offcanvas-header"
          style={{ backgroundColor: "#ffffff", borderBottomColor: "#dee2e6" }}
        >
          <h5 className="offcanvas-title" id="visits-filter-label">
            Filters
            {activeFilterCount > 0 && (
              <span className="badge bg-primary ms-2">
                {activeFilterCount} active
              </span>
            )}
          </h5>
          <button
            type="button"
            className="btn-close btn-close-dark"
            onClick={() => setFiltersOpen(false)}
            aria-label="Close filters"
          />
        </div>
        <div className="offcanvas-body" style={{ backgroundColor: "#ffffff" }}>
          {clinicalProviders.length > 0 && (
            <div className="mb-4">
              <span className="form-label d-block fw-semibold mb-2">
                Scheduled Provider
              </span>
              <div className="d-flex flex-wrap gap-1">
                {clinicalProviders
                  .sort((a, b) => {
                    const nameA =
                      personByUserId.get(String(a._id))?.display_name ??
                      a.email;
                    const nameB =
                      personByUserId.get(String(b._id))?.display_name ??
                      b.email;
                    return nameA.localeCompare(nameB);
                  })
                  .map((u) => {
                    const person = personByUserId.get(String(u._id));
                    const label =
                      person?.display_name ?? person?.full_name ?? u.email;
                    return (
                      <div key={u._id}>
                        <input
                          type="checkbox"
                          className="btn-check"
                          id={`vprov-${u._id}`}
                          autoComplete="off"
                          checked={providerFilter.includes(u._id)}
                          onChange={() => toggleProvider(u._id)}
                        />
                        <label
                          className="btn btn-sm btn-outline-secondary"
                          htmlFor={`vprov-${u._id}`}
                        >
                          {label}
                        </label>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {locations.filter((l) => l.is_active !== false).length > 0 && (
            <div className="mb-4">
              <span className="form-label d-block fw-semibold mb-2">
                Location
              </span>
              <div className="d-flex flex-wrap gap-1">
                {locations
                  .filter((l) => l.is_active !== false)
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((l) => (
                    <div key={l._id}>
                      <input
                        type="checkbox"
                        className="btn-check"
                        id={`vloc-${l._id}`}
                        autoComplete="off"
                        checked={locationFilter.includes(l._id)}
                        onChange={() => toggleLocation(l._id)}
                      />
                      <label
                        className="btn btn-sm btn-outline-secondary"
                        htmlFor={`vloc-${l._id}`}
                      >
                        {l.name}
                      </label>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <div className="mb-4">
            <span className="form-label d-block fw-semibold mb-2">
              Appointment Status
            </span>
            <div className="d-flex flex-wrap gap-1">
              {Object.entries(APPOINTMENT_STATUS_LABELS).map(
                ([value, label]) => (
                  <div key={value}>
                    <input
                      type="checkbox"
                      className="btn-check"
                      id={`vappt-${value}`}
                      autoComplete="off"
                      checked={appointmentStatusFilter.includes(value)}
                      onChange={() => toggleAppointmentStatus(value)}
                    />
                    <label
                      className="btn btn-sm btn-outline-secondary"
                      htmlFor={`vappt-${value}`}
                    >
                      {label}
                    </label>
                  </div>
                ),
              )}
            </div>
          </div>

          <div className="mb-4">
            <span className="form-label d-block fw-semibold mb-2">
              Visit Status
            </span>
            <div className="d-flex flex-wrap gap-1">
              {Object.entries(VISIT_STATUS_LABELS).map(([value, label]) => (
                <div key={value}>
                  <input
                    type="checkbox"
                    className="btn-check"
                    id={`vvisit-${value}`}
                    autoComplete="off"
                    checked={visitStatusFilter.includes(value)}
                    onChange={() => toggleVisitStatus(value)}
                  />
                  <label
                    className="btn btn-sm btn-outline-secondary"
                    htmlFor={`vvisit-${value}`}
                  >
                    {label}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <span className="form-label d-block fw-semibold mb-2">
              Visibility
            </span>
            <div className="d-flex flex-wrap gap-1">
              <div>
                <input
                  type="checkbox"
                  className="btn-check"
                  id="vvis-cancelled"
                  autoComplete="off"
                  checked={showCancelled}
                  onChange={() => setShowCancelled((v) => !v)}
                />
                <label
                  className="btn btn-sm btn-outline-secondary"
                  htmlFor="vvis-cancelled"
                >
                  Show Cancelled
                </label>
              </div>
              <div>
                <input
                  type="checkbox"
                  className="btn-check"
                  id="vvis-noshow"
                  autoComplete="off"
                  checked={showNoShow}
                  onChange={() => setShowNoShow((v) => !v)}
                />
                <label
                  className="btn btn-sm btn-outline-secondary"
                  htmlFor="vvis-noshow"
                >
                  Show No-Show
                </label>
              </div>
            </div>
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => {
                clearAllFilters();
                setFiltersOpen(false);
              }}
            >
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* ── error ────────────────────────────────────────────────────────── */}
      {error && (
        <div className="alert alert-danger py-2 small mb-3" role="alert">
          <i
            className="bi bi-exclamation-triangle-fill me-2"
            aria-hidden="true"
          />
          {error}
        </div>
      )}

      {/* ── stat cards ───────────────────────────────────────────────────── */}
      <div className="row g-2 mb-3">
        <StatCard
          icon="bi-calendar-check"
          label="Scheduled"
          value={stats.scheduled}
          color="primary"
          loading={loading}
        />
        <StatCard
          icon="bi-door-open"
          label="Checked In"
          value={stats.inClinic}
          color="primary"
          loading={loading}
        />
        <StatCard
          icon="bi-check2-circle"
          label="Completed"
          value={stats.completed}
          color="primary"
          loading={loading}
        />
        <StatCard
          icon="bi-clipboard2-pulse"
          label="Open Visits"
          value={stats.openVisits}
          color="primary"
          loading={loading}
        />
      </div>

      {/* ── main two-column body ─────────────────────────────────────────── */}
      <div className="row g-3 flex-grow-1" style={{ minHeight: 0 }}>
        {/* ── left: appointment list ── */}
        <div
          className="col-12 col-lg-5"
          style={{
            maxHeight: "calc(100vh - 300px)",
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div className="d-flex mb-2 flex-shrink-0">
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() => setApptEditModal({ open: true, id: null })}
            >
              <i className="bi bi-calendar-plus me-1" aria-hidden="true" />
              New Appointment
            </button>
          </div>

          <div
            className="d-flex flex-column gap-0"
            style={{ flex: 1, minHeight: 0, overflowY: "auto" }}
          >
            {loading ? (
              <div className="text-center py-5 text-secondary">
                <div
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                >
                  <span className="visually-hidden">Loading…</span>
                </div>
                Loading…
              </div>
            ) : displayList.length === 0 ? (
              <div className="card">
                <div className="card-body text-center text-secondary py-5">
                  <i
                    className="bi bi-calendar-x fs-2 mb-2 d-block"
                    aria-hidden="true"
                  />
                  No appointments for {formatDisplayDate(selectedDate)}.
                </div>
              </div>
            ) : (
              displayList.map(({ id, item }) => (
                <VisitAppointmentCard
                  key={id}
                  appointment={item}
                  visit={visitMap.get(String(id)) ?? null}
                  patient={item.patient ?? patientMap[item.patient_id] ?? null}
                  providerName={getProviderName(item.provider_id)}
                  providerPerson={
                    item.provider_id
                      ? (personByUserId.get(String(item.provider_id)) ?? null)
                      : null
                  }
                  isSelected={selectedAppointmentId === id}
                  onClick={() => handleSelectAppointment(id)}
                />
              ))
            )}
          </div>
        </div>

        {/* ── right: patient detail panel ── */}
        <div
          className="col-12 col-lg-7"
          ref={panelRef}
          style={{ maxHeight: "calc(100vh - 300px)", minHeight: 0 }}
        >
          <PatientDetailPanel
            key={selectedPatient?._id ?? "no-patient"}
            patient={selectedPatient}
            client={selectedClient}
            appointment={selectedAppointment}
            providerName={getProviderName(selectedAppointment?.provider_id)}
            providerPerson={
              selectedAppointment?.provider_id
                ? (personByUserId.get(
                    String(selectedAppointment.provider_id),
                  ) ?? null)
                : null
            }
            renderingProviderName={getProviderName(
              selectedVisit?.rendering_provider_id,
            )}
            renderingProviderPerson={
              selectedVisit?.rendering_provider_id
                ? (personByUserId.get(
                    String(selectedVisit.rendering_provider_id),
                  ) ?? null)
                : null
            }
            visit={selectedVisit}
            visitsLoading={loading}
            onStatusChange={handleStatusChange}
            onEditAppointment={(apptId) =>
              setApptEditModal({ open: true, id: apptId })
            }
          />
        </div>
      </div>

      {/* ── appointment edit modal ── */}
      <AppointmentFormModal
        show={apptEditModal.open}
        onClose={() => setApptEditModal({ open: false, id: null })}
        appointmentId={apptEditModal.id}
        defaultDate={toDateString(selectedDate)}
        onSaved={(saved) => {
          setAppointments((prev) => {
            const idx = prev.findIndex((a) => a._id === saved._id);
            return idx >= 0
              ? prev.map((a) => (a._id === saved._id ? saved : a))
              : [...prev, saved].sort(
                  (a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at),
                );
          });
          setApptEditModal({ open: false, id: null });
        }}
        onDeleted={(deletedId) => {
          setAppointments((prev) => prev.filter((a) => a._id !== deletedId));
          setApptEditModal({ open: false, id: null });
        }}
      />
    </div>
  );
};

export default VisitsPage;

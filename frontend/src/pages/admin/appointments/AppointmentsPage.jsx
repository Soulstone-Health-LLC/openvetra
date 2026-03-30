import { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { toast } from "react-toastify";
import * as appointmentsApi from "../../../api/appointments.js";
import * as patientsApi from "../../../api/patients.js";
import * as locationsApi from "../../../api/locations.js";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import AppointmentFormModal from "../../../components/appointments/AppointmentFormModal.jsx";
import { useAuth } from "../../../hooks/useAuth.js";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;
const LS_KEY = "openvetra.appts.prefs";

const loadPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? "{}");
  } catch {
    return {};
  }
};

const STATUS_CONFIG = {
  scheduled: { label: "Scheduled", badge: "primary" },
  confirmed: { label: "Confirmed", badge: "info" },
  "checked-in": { label: "Checked In", badge: "warning" },
  "in-progress": { label: "In Progress", badge: "warning" },
  completed: { label: "Completed", badge: "success" },
  cancelled: { label: "Cancelled", badge: "secondary" },
  "no-show": { label: "No Show", badge: "danger" },
};

const STATUS_COLORS = {
  scheduled: "#0d6efd",
  confirmed: "#0dcaf0",
  "checked-in": "#ffc107",
  "in-progress": "#fd7e14",
  completed: "#198754",
  cancelled: "#6c757d",
  "no-show": "#dc3545",
};

// statuses whose background color requires dark (black) text for legibility
const DARK_TEXT_STATUSES = new Set(["checked-in", "confirmed"]);

const TYPE_LABELS = {
  wellness: "Wellness",
  sick: "Sick",
  surgery: "Surgery",
  dental: "Dental",
  "follow-up": "Follow-up",
  vaccine: "Vaccine",
  other: "Other",
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ─── week time-grid constants ─────────────────────────────────────────────────

const WEEK_GRID_START = 0; // first visible hour (12:00 AM)
const WEEK_GRID_END = 24; // last visible hour  (12:00 AM next day — exclusive)
const WEEK_HOUR_PX = 64; // px height per hour

const WEEK_HOURS = Array.from(
  { length: WEEK_GRID_END - WEEK_GRID_START },
  (_, i) => WEEK_GRID_START + i,
);

const formatHour = (h) =>
  h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`;

// ─── helpers ──────────────────────────────────────────────────────────────────

/**
 * Assigns a horizontal column index to each appointment so that overlapping
 * appointments are shown side-by-side instead of stacked.
 * Returns a Map<appt._id, { col, totalCols }>.
 */
const computeColumns = (appts) => {
  const sorted = [...appts].sort((a, b) => {
    const toMin = (iso) => {
      const d = new Date(iso);
      return d.getHours() * 60 + d.getMinutes();
    };
    return toMin(a.scheduled_at) - toMin(b.scheduled_at);
  });

  // lane[i] = end minute of the last appointment placed in lane i
  const lanes = [];
  const colMap = new Map(); // _id -> col

  for (const appt of sorted) {
    const d = new Date(appt.scheduled_at);
    const start = d.getHours() * 60 + d.getMinutes();
    const end = start + (appt.duration_minutes ?? 30);
    let col = lanes.findIndex((laneEnd) => laneEnd <= start);
    if (col === -1) {
      col = lanes.length;
      lanes.push(end);
    } else lanes[col] = end;
    colMap.set(appt._id, { col, end });
  }

  // totalCols for each appt = widest overlap group it belongs to
  const result = new Map();
  for (const appt of sorted) {
    const d = new Date(appt.scheduled_at);
    const start = d.getHours() * 60 + d.getMinutes();
    const end = start + (appt.duration_minutes ?? 30);
    let maxCol = colMap.get(appt._id).col;
    for (const other of sorted) {
      if (other._id === appt._id) continue;
      const od = new Date(other.scheduled_at);
      const os = od.getHours() * 60 + od.getMinutes();
      const oe = os + (other.duration_minutes ?? 30);
      if (start < oe && end > os)
        maxCol = Math.max(maxCol, colMap.get(other._id).col);
    }
    result.set(appt._id, {
      col: colMap.get(appt._id).col,
      totalCols: maxCol + 1,
    });
  }
  return result;
};

const formatDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return (
    d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }) +
    " · " +
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
  );
};

const formatTime = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const buildMonthGrid = (year, month) => {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startPad = first.getDay(); // 0=Sun
  const days = [];
  for (let i = startPad - 1; i >= 0; i--) {
    days.push({ date: new Date(year, month, -i), current: false });
  }
  for (let i = 1; i <= last.getDate(); i++) {
    days.push({ date: new Date(year, month, i), current: true });
  }
  while (days.length % 7 !== 0) {
    days.push({
      date: new Date(
        year,
        month + 1,
        days.length - last.getDate() - startPad + 1,
      ),
      current: false,
    });
  }
  while (days.length < 42) {
    days.push({
      date: new Date(
        year,
        month + 1,
        days.length - last.getDate() - startPad + 1,
      ),
      current: false,
    });
  }
  return days;
};

const getWeekDays = (pivotDate) => {
  const d = new Date(pivotDate);
  d.setDate(d.getDate() - d.getDay()); // back to Sunday
  d.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, i) => {
    const wd = new Date(d);
    wd.setDate(d.getDate() + i);
    return wd;
  });
};

// ─── main page ────────────────────────────────────────────────────────────────

const AppointmentsPage = () => {
  const { user } = useAuth();
  const isAdmin = user?.app_role === "admin";

  // ── data ──────────────────────────────────────────────────────────────────
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ── UI state ──────────────────────────────────────────────────────────────
  const [view, setView] = useState(() => loadPrefs().view ?? "list"); // 'list' | 'calendar'
  const [calendarMode, setCalendarMode] = useState(
    () => loadPrefs().calendarMode ?? "month",
  ); // 'month' | 'week'
  const [calendarDate, setCalendarDate] = useState(() => {
    const d = new Date();
    const mode = loadPrefs().calendarMode ?? "month";
    return mode === "week" || mode === "day"
      ? d
      : new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [search, setSearch] = useState(() => loadPrefs().search ?? "");
  const [statusFilter, setStatusFilter] = useState(() => {
    const stored = loadPrefs().statusFilter;
    return Array.isArray(stored) ? stored : [];
  });
  const [dateFrom, setDateFrom] = useState(() => loadPrefs().dateFrom ?? "");
  const [dateTo, setDateTo] = useState(() => loadPrefs().dateTo ?? "");
  const [locationFilter, setLocationFilter] = useState(() => {
    const stored = loadPrefs().locationFilter;
    return Array.isArray(stored) ? stored : [];
  });
  const [providerFilter, setProviderFilter] = useState(() => {
    const stored = loadPrefs().providerFilter;
    return Array.isArray(stored) ? stored : [];
  });
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState(null);
  const [actioning, setActioning] = useState(false);

  // ── appointment form modal ─────────────────────────────────────────────────
  const [apptModal, setApptModal] = useState({
    open: false,
    id: null,
    date: null,
    time: null,
  });
  const openApptModal = ({ id = null, date = null, time = null } = {}) =>
    setApptModal({ open: true, id, date, time });

  // ── week time-grid scroll ref ─────────────────────────────────────────────
  const weekScrollRef = useRef(null);

  useLayoutEffect(() => {
    if (
      view !== "calendar" ||
      (calendarMode !== "week" && calendarMode !== "day") ||
      !weekScrollRef.current
    )
      return;
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const scrollPx = ((nowMin - WEEK_GRID_START * 60) * WEEK_HOUR_PX) / 60;
    // Scroll so current time is visible ~2 hours from the top.
    // Does not depend on clientHeight, so it works regardless of when layout resolves.
    weekScrollRef.current.scrollTop = Math.max(0, scrollPx - WEEK_HOUR_PX * 2);
  }, [view, calendarMode, loading]);

  // ── persist preferences ───────────────────────────────────────────────────
  useEffect(() => {
    try {
      localStorage.setItem(
        LS_KEY,
        JSON.stringify({
          view,
          calendarMode,
          search,
          statusFilter,
          dateFrom,
          dateTo,
          locationFilter,
          providerFilter,
        }),
      );
    } catch {
      /* storage unavailable — silently ignore */
    }
  }, [
    view,
    calendarMode,
    search,
    statusFilter,
    dateFrom,
    dateTo,
    locationFilter,
    providerFilter,
  ]);

  // ── load data ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [apptRes, patientRes, locationRes, userRes, personRes] =
          await Promise.all([
            appointmentsApi.getAll(),
            patientsApi.getAll(),
            locationsApi.getAll(),
            usersApi.getAll(),
            personsApi.getAll(),
          ]);
        if (cancelled) return;
        setAppointments(apptRes.data ?? []);
        setPatients(patientRes.data ?? []);
        setLocations(locationRes.data ?? []);
        setUsers(userRes.data ?? []);
        setPersons(personRes.data ?? []);
      } catch {
        if (!cancelled) setError("Failed to load appointments.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── lookup maps ───────────────────────────────────────────────────────────
  const patientMap = useMemo(
    () => Object.fromEntries(patients.map((p) => [p._id, p])),
    [patients],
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

  // ── filtered list ─────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments
      .filter((a) => {
        if (statusFilter.length > 0 && !statusFilter.includes(a.status))
          return false;
        if (
          locationFilter.length > 0 &&
          !locationFilter.includes(a.location_id)
        )
          return false;
        if (
          providerFilter.length > 0 &&
          !providerFilter.includes(a.provider_id)
        )
          return false;
        if (view === "list") {
          if (dateFrom && new Date(a.scheduled_at) < new Date(dateFrom))
            return false;
          if (dateTo) {
            const to = new Date(dateTo);
            to.setHours(23, 59, 59, 999);
            if (new Date(a.scheduled_at) > to) return false;
          }
        }
        if (q) {
          const name = (patientMap[a.patient_id]?.name ?? "").toLowerCase();
          if (!name.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  }, [
    appointments,
    statusFilter,
    locationFilter,
    providerFilter,
    dateFrom,
    dateTo,
    search,
    patientMap,
    view,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // ── appointments by date (for calendar) ───────────────────────────────────
  const appointmentsByDate = useMemo(() => {
    const map = {};
    filtered.forEach((a) => {
      const key = formatDateKey(new Date(a.scheduled_at));
      if (!map[key]) map[key] = [];
      map[key].push(a);
    });
    Object.values(map).forEach((arr) =>
      arr.sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)),
    );
    return map;
  }, [filtered]);

  // ── calendar grids ────────────────────────────────────────────────────────
  const monthGrid = useMemo(
    () => buildMonthGrid(calendarDate.getFullYear(), calendarDate.getMonth()),
    [calendarDate],
  );
  const weekDays = useMemo(() => getWeekDays(calendarDate), [calendarDate]);

  const todayKey = formatDateKey(new Date());

  const calendarTitle =
    calendarMode === "month"
      ? `${MONTH_NAMES[calendarDate.getMonth()]} ${calendarDate.getFullYear()}`
      : calendarMode === "day"
        ? calendarDate.toLocaleDateString(undefined, {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })
        : (() => {
            if (!weekDays.length) return "";
            const s = weekDays[0];
            const e = weekDays[6];
            if (s.getMonth() === e.getMonth())
              return `${MONTH_NAMES[s.getMonth()]} ${s.getDate()}–${e.getDate()}, ${s.getFullYear()}`;
            return `${MONTH_NAMES[s.getMonth()]} ${s.getDate()} – ${MONTH_NAMES[e.getMonth()]} ${e.getDate()}, ${e.getFullYear()}`;
          })();

  // ── navigation ────────────────────────────────────────────────────────────
  const prevPeriod = () => {
    if (calendarMode === "month") {
      setCalendarDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
    } else if (calendarMode === "day") {
      setCalendarDate((d) => {
        const nd = new Date(d);
        nd.setDate(d.getDate() - 1);
        return nd;
      });
    } else {
      setCalendarDate((d) => {
        const nd = new Date(d);
        nd.setDate(d.getDate() - 7);
        return nd;
      });
    }
  };

  const nextPeriod = () => {
    if (calendarMode === "month") {
      setCalendarDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
    } else if (calendarMode === "day") {
      setCalendarDate((d) => {
        const nd = new Date(d);
        nd.setDate(d.getDate() + 1);
        return nd;
      });
    } else {
      setCalendarDate((d) => {
        const nd = new Date(d);
        nd.setDate(d.getDate() + 7);
        return nd;
      });
    }
  };

  const goToday = () => {
    const d = new Date();
    setCalendarDate(
      calendarMode === "month" ? new Date(d.getFullYear(), d.getMonth(), 1) : d,
    );
  };

  // ── actions ───────────────────────────────────────────────────────────────
  const handleCancel = (appt) => {
    const name = patientMap[appt.patient_id]?.name ?? "this appointment";
    setConfirm({
      title: "Cancel Appointment",
      message: `Cancel the appointment for "${name}"?`,
      confirmLabel: "Cancel Appointment",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          const res = await appointmentsApi.updateStatus(appt._id, "cancelled");
          setAppointments((prev) =>
            prev.map((a) => (a._id === appt._id ? res.data : a)),
          );
          toast.success("Appointment cancelled.");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to cancel appointment.",
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  const handleDelete = (appt) => {
    const name = patientMap[appt.patient_id]?.name ?? "this appointment";
    setConfirm({
      title: "Delete Appointment",
      message: `Permanently delete the appointment for "${name}"? This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          await appointmentsApi.remove(appt._id);
          setAppointments((prev) => prev.filter((a) => a._id !== appt._id));
          toast.success("Appointment deleted.");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to delete appointment.",
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  const toggleStatus = (val) => {
    setStatusFilter((prev) =>
      prev.includes(val) ? prev.filter((s) => s !== val) : [...prev, val],
    );
    setPage(1);
  };

  const toggleLocation = (val) => {
    setLocationFilter((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val],
    );
    setPage(1);
  };

  const toggleProvider = (val) => {
    setProviderFilter((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val],
    );
    setPage(1);
  };

  const [filtersOpen, setFiltersOpen] = useState(false);

  const clearAllFilters = () => {
    setSearch("");
    setStatusFilter([]);
    setLocationFilter([]);
    setProviderFilter([]);
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  const activeFilterCount =
    statusFilter.length +
    locationFilter.length +
    providerFilter.length +
    (view === "list" && dateFrom ? 1 : 0) +
    (view === "list" && dateTo ? 1 : 0);

  const getMenuItems = (appt) => {
    const canCancel = !["cancelled", "completed", "no-show"].includes(
      appt.status,
    );
    const items = [
      { label: "Edit", onClick: () => openApptModal({ id: appt._id }) },
    ];
    if (canCancel) {
      items.push({ type: "divider" });
      items.push({
        label: "Cancel Appointment",
        onClick: () => handleCancel(appt),
        variant: "danger",
      });
    }
    if (isAdmin) {
      items.push({ type: "divider" });
      items.push({
        label: "Delete",
        onClick: () => handleDelete(appt),
        variant: "danger",
      });
    }
    return items;
  };

  // ── loading / error states ────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
      </div>
    );
  }

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 0,
        overflow: "hidden",
      }}
    >
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Appointments</h1>
        <div className="d-flex gap-2 flex-wrap">
          {/* view toggle */}
          <div
            className="btn-group btn-group-sm"
            role="group"
            aria-label="View toggle"
          >
            <button
              type="button"
              className={`btn ${view === "list" ? "btn-secondary" : "btn-outline-secondary"}`}
              onClick={() => setView("list")}
            >
              <i className="bi bi-list-ul me-1" aria-hidden="true" />
              List
            </button>
            <button
              type="button"
              className={`btn ${view === "calendar" ? "btn-secondary" : "btn-outline-secondary"}`}
              onClick={() => {
                setView("calendar");
                const d = new Date();
                setCalendarDate(
                  calendarMode === "month"
                    ? new Date(d.getFullYear(), d.getMonth(), 1)
                    : d,
                );
              }}
            >
              <i className="bi bi-calendar3 me-1" aria-hidden="true" />
              Calendar
            </button>
          </div>
          {/* calendar mode toggle */}
          {view === "calendar" && (
            <div
              className="btn-group btn-group-sm"
              role="group"
              aria-label="Calendar mode"
            >
              <button
                type="button"
                className={`btn ${calendarMode === "month" ? "btn-secondary" : "btn-outline-secondary"}`}
                onClick={() => {
                  setCalendarMode("month");
                  const d = new Date();
                  setCalendarDate(new Date(d.getFullYear(), d.getMonth(), 1));
                }}
              >
                Month
              </button>
              <button
                type="button"
                className={`btn ${calendarMode === "week" ? "btn-secondary" : "btn-outline-secondary"}`}
                onClick={() => {
                  setCalendarMode("week");
                  setCalendarDate(new Date());
                }}
              >
                Week
              </button>
              <button
                type="button"
                className={`btn ${calendarMode === "day" ? "btn-secondary" : "btn-outline-secondary"}`}
                onClick={() => {
                  setCalendarMode("day");
                  setCalendarDate(new Date());
                }}
              >
                Day
              </button>
            </div>
          )}
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => openApptModal()}
          >
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            Add Appointment
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          <i
            className="bi bi-exclamation-triangle-fill me-2"
            aria-hidden="true"
          />
          {error}
        </div>
      )}

      {/* ── filter toolbar ────────────────────────────────────────────────── */}
      <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
        <div className="input-group input-group-sm" style={{ maxWidth: 240 }}>
          <span className="input-group-text">
            <i className="bi bi-search" aria-hidden="true" />
          </span>
          <input
            id="appt-search"
            type="search"
            className="form-control"
            placeholder="Search patient…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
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
        {/* active chips */}
        {statusFilter.map((s) => (
          <button
            key={s}
            type="button"
            className="btn btn-sm d-flex align-items-center gap-1"
            style={{
              backgroundColor: STATUS_COLORS[s],
              borderColor: STATUS_COLORS[s],
              color: DARK_TEXT_STATUSES.has(s) ? "#000" : "#fff",
              paddingTop: "0.15rem",
              paddingBottom: "0.15rem",
            }}
            onClick={() => toggleStatus(s)}
            aria-label={`Remove ${STATUS_CONFIG[s].label} filter`}
          >
            {STATUS_CONFIG[s].label}
            <i className="bi bi-x" aria-hidden="true" />
          </button>
        ))}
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
        {providerFilter.map((id) => (
          <button
            key={id}
            type="button"
            className="btn btn-sm btn-secondary d-flex align-items-center gap-1"
            style={{ paddingTop: "0.15rem", paddingBottom: "0.15rem" }}
            onClick={() => toggleProvider(id)}
            aria-label={`Remove ${userMap[id]?.name ?? userMap[id]?.email ?? id} filter`}
          >
            {userMap[id]?.name ?? userMap[id]?.email ?? id}
            <i className="bi bi-x" aria-hidden="true" />
          </button>
        ))}
        {view === "list" && dateFrom && (
          <button
            type="button"
            className="btn btn-sm btn-secondary d-flex align-items-center gap-1"
            style={{ paddingTop: "0.15rem", paddingBottom: "0.15rem" }}
            onClick={() => setDateFrom("")}
            aria-label="Remove from-date filter"
          >
            From {dateFrom}
            <i className="bi bi-x" aria-hidden="true" />
          </button>
        )}
        {view === "list" && dateTo && (
          <button
            type="button"
            className="btn btn-sm btn-secondary d-flex align-items-center gap-1"
            style={{ paddingTop: "0.15rem", paddingBottom: "0.15rem" }}
            onClick={() => setDateTo("")}
            aria-label="Remove to-date filter"
          >
            To {dateTo}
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

      {/* ── filter offcanvas ──────────────────────────────────────────────── */}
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
        aria-labelledby="filter-offcanvas-label"
      >
        <div
          className="offcanvas-header"
          style={{ backgroundColor: "#ffffff", borderBottomColor: "#dee2e6" }}
        >
          <h5 className="offcanvas-title" id="filter-offcanvas-label">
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
          <div className="mb-4">
            <span className="form-label d-block fw-semibold mb-2">Status</span>
            <div className="d-flex flex-wrap gap-1">
              {Object.entries(STATUS_CONFIG).map(([val, { label }]) => (
                <div key={val}>
                  <input
                    type="checkbox"
                    className="btn-check"
                    id={`status-${val}`}
                    autoComplete="off"
                    checked={statusFilter.includes(val)}
                    onChange={() => toggleStatus(val)}
                  />
                  <label
                    className="btn btn-sm"
                    htmlFor={`status-${val}`}
                    style={
                      statusFilter.includes(val)
                        ? {
                            backgroundColor: STATUS_COLORS[val],
                            borderColor: STATUS_COLORS[val],
                            color: DARK_TEXT_STATUSES.has(val)
                              ? "#000"
                              : "#fff",
                          }
                        : {
                            backgroundColor: "transparent",
                            borderColor: STATUS_COLORS[val],
                            color: STATUS_COLORS[val],
                          }
                    }
                  >
                    {label}
                  </label>
                </div>
              ))}
            </div>
          </div>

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
                        id={`loc-${l._id}`}
                        autoComplete="off"
                        checked={locationFilter.includes(l._id)}
                        onChange={() => toggleLocation(l._id)}
                      />
                      <label
                        className="btn btn-sm btn-outline-secondary"
                        htmlFor={`loc-${l._id}`}
                      >
                        {l.name}
                      </label>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {users.filter((u) => {
            const p = personByUserId.get(String(u._id));
            return p && ["veterinarian", "vet tech"].includes(p.staff_role);
          }).length > 0 && (
            <div className="mb-4">
              <span className="form-label d-block fw-semibold mb-2">
                Provider
              </span>
              <div className="d-flex flex-wrap gap-1">
                {users
                  .filter((u) => {
                    const p = personByUserId.get(String(u._id));
                    return (
                      p && ["veterinarian", "vet tech"].includes(p.staff_role)
                    );
                  })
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
                          id={`prov-${u._id}`}
                          autoComplete="off"
                          checked={providerFilter.includes(u._id)}
                          onChange={() => toggleProvider(u._id)}
                        />
                        <label
                          className="btn btn-sm btn-outline-secondary"
                          htmlFor={`prov-${u._id}`}
                        >
                          {label}
                        </label>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {view === "list" && (
            <div className="mb-4">
              <span className="form-label d-block fw-semibold mb-2">
                Date range
              </span>
              <div className="d-flex flex-column gap-2">
                <div>
                  <label
                    htmlFor="date-from"
                    className="form-label form-label-sm"
                  >
                    From
                  </label>
                  <input
                    id="date-from"
                    type="date"
                    className="form-control form-control-sm"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="date-to" className="form-label form-label-sm">
                    To
                  </label>
                  <input
                    id="date-to"
                    type="date"
                    className="form-control form-control-sm"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
        {activeFilterCount > 0 && (
          <div
            className="p-3 border-top"
            style={{ backgroundColor: "#ffffff" }}
          >
            <button
              type="button"
              className="btn btn-outline-secondary w-100"
              onClick={() => {
                clearAllFilters();
                setFiltersOpen(false);
              }}
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* ══ LIST VIEW ══════════════════════════════════════════════════════════ */}
      {view === "list" && (
        <>
          {/* ── table ─────────────────────────────────────────── */}
          <div className="card">
            <div className="card-body p-0">
              <div className="table-responsive">
                <table
                  className="table table-hover mb-0"
                  aria-label="Appointments"
                >
                  <thead>
                    <tr>
                      <th scope="col">Patient</th>
                      <th scope="col">Date & Time</th>
                      <th scope="col">Type</th>
                      <th scope="col">Location</th>
                      <th scope="col">Provider</th>
                      <th scope="col">Status</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-4">
                          No appointments found.
                        </td>
                      </tr>
                    ) : (
                      paginated.map((a) => {
                        const statusCfg =
                          STATUS_CONFIG[a.status] ?? STATUS_CONFIG.scheduled;
                        return (
                          <tr key={a._id}>
                            <td className="fw-semibold">
                              <button
                                type="button"
                                className="btn btn-link p-0 fw-semibold text-start"
                                onClick={() => openApptModal({ id: a._id })}
                              >
                                {patientMap[a.patient_id]?.name ?? "—"}
                              </button>
                            </td>
                            <td style={{ whiteSpace: "nowrap" }}>
                              {formatDateTime(a.scheduled_at)}
                              {a.duration_minutes && (
                                <div className="text-muted small">
                                  {a.duration_minutes} min
                                </div>
                              )}
                            </td>
                            <td>
                              {a.appointment_type
                                ? (TYPE_LABELS[a.appointment_type] ??
                                  a.appointment_type)
                                : "—"}
                            </td>
                            <td>{locationMap[a.location_id]?.name ?? "—"}</td>
                            <td>{userMap[a.provider_id]?.email ?? "—"}</td>
                            <td>
                              <span
                                className="badge"
                                style={{
                                  backgroundColor: STATUS_COLORS[a.status],
                                  color: DARK_TEXT_STATUSES.has(a.status)
                                    ? "#000"
                                    : "#fff",
                                }}
                              >
                                {statusCfg.label}
                              </span>
                            </td>
                            <td className="text-end" style={{ width: "48px" }}>
                              <ActionMenu
                                ariaLabel="Appointment actions"
                                disabled={actioning}
                                items={getMenuItems(a)}
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-3 py-2 border-top">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  onPageChange={setPage}
                  totalItems={filtered.length}
                  perPage={PAGE_SIZE}
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* ══ CALENDAR VIEW ══════════════════════════════════════════════════════ */}
      {view === "calendar" && (
        <div
          className="card"
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minHeight: 0,
            overflow: "hidden",
          }}
        >
          {/* ── calendar nav ──────────────────────────────────── */}
          <div className="card-header">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr auto 1fr",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              {/* left — empty, balances the grid */}
              <div />

              {/* center — prev / title / next */}
              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={prevPeriod}
                  aria-label="Previous"
                >
                  <i className="bi bi-chevron-left" aria-hidden="true" />
                </button>
                <span
                  className="fw-semibold"
                  style={{ minWidth: "220px", textAlign: "center" }}
                >
                  {calendarTitle}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={nextPeriod}
                  aria-label="Next"
                >
                  <i className="bi bi-chevron-right" aria-hidden="true" />
                </button>
              </div>

              {/* right — Today button */}
              <div className="d-flex justify-content-end">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={goToday}
                >
                  Today
                </button>
              </div>
            </div>
          </div>

          {/* ── month grid ────────────────────────────────────── */}
          {calendarMode === "month" && (
            <div
              className="card-body p-0"
              style={{ flex: 1, overflow: "auto" }}
            >
              <table
                className="table table-bordered mb-0"
                style={{ tableLayout: "fixed", height: "100%" }}
              >
                <thead>
                  <tr>
                    {DAY_SHORT.map((d) => (
                      <th
                        key={d}
                        className="text-center small fw-semibold py-2"
                        style={{ width: "14.28%" }}
                      >
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody style={{ height: "100%" }}>
                  {Array.from({ length: monthGrid.length / 7 }).map(
                    (_, rowIdx) => (
                      <tr key={rowIdx}>
                        {monthGrid
                          .slice(rowIdx * 7, rowIdx * 7 + 7)
                          .map(({ date, current }) => {
                            const key = formatDateKey(date);
                            const dayAppts = appointmentsByDate[key] ?? [];
                            const isToday = key === todayKey;
                            const isPast = key < todayKey;
                            return (
                              <td
                                key={key}
                                className="cal-month-day"
                                style={{
                                  minHeight: 90,
                                  verticalAlign: "top",
                                  padding: "4px",
                                  cursor: "pointer",
                                  opacity: current ? 1 : 0.4,
                                  backgroundColor: isPast
                                    ? "rgba(0,0,0,0.08)"
                                    : undefined,
                                }}
                                onClick={() => openApptModal({ date: key })}
                              >
                                <div className="text-end mb-1">
                                  <span
                                    className={`small fw-semibold ${isToday ? "text-white" : ""}`}
                                    style={
                                      isToday
                                        ? {
                                            background: "#0d6efd",
                                            borderRadius: "50%",
                                            padding: "0 5px",
                                          }
                                        : {}
                                    }
                                  >
                                    {date.getDate()}
                                  </span>
                                </div>
                                {dayAppts.slice(0, 3).map((appt) => (
                                  <div
                                    key={appt._id}
                                    className="text-white rounded px-1 mb-1"
                                    style={{
                                      backgroundColor:
                                        STATUS_COLORS[appt.status] ?? "#6c757d",
                                      fontSize: "0.67rem",
                                      lineHeight: 1.5,
                                      cursor: "pointer",
                                      whiteSpace: "nowrap",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openApptModal({ id: appt._id });
                                    }}
                                    role="button"
                                    title={`${patientMap[appt.patient_id]?.name ?? "?"} · ${formatTime(appt.scheduled_at)}`}
                                  >
                                    <span className="fw-semibold">
                                      {formatTime(appt.scheduled_at)}
                                    </span>{" "}
                                    {patientMap[appt.patient_id]?.name ?? "?"}
                                  </div>
                                ))}
                                {dayAppts.length > 3 && (
                                  <div
                                    className="text-muted"
                                    style={{ fontSize: "0.67rem" }}
                                  >
                                    +{dayAppts.length - 3} more
                                  </div>
                                )}
                              </td>
                            );
                          })}
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}

          {calendarMode === "week" &&
            (() => {
              const totalHeight = WEEK_HOURS.length * WEEK_HOUR_PX;
              const now = new Date();
              const nowMin = now.getHours() * 60 + now.getMinutes();
              const nowTop =
                ((nowMin - WEEK_GRID_START * 60) * WEEK_HOUR_PX) / 60;
              const showNowLine =
                nowMin >= WEEK_GRID_START * 60 && nowMin < WEEK_GRID_END * 60;

              return (
                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    overflowX: "auto",
                    minHeight: 0,
                  }}
                >
                  <div
                    style={{
                      minWidth: 560,
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      minHeight: 0,
                    }}
                  >
                    {/* sticky day header */}
                    <div
                      className="border-bottom"
                      style={{
                        display: "grid",
                        gridTemplateColumns: "52px repeat(7, 1fr)",
                        position: "sticky",
                        top: 0,
                        zIndex: 3,
                        background: "var(--bs-card-bg, #fff)",
                      }}
                    >
                      <div /> {/* time-gutter spacer */}
                      {weekDays.map((day) => {
                        const key = formatDateKey(day);
                        const isToday = key === todayKey;
                        return (
                          <div
                            key={key}
                            className={`text-center py-2 small fw-semibold${isToday ? " text-primary" : ""}`}
                          >
                            <div>{DAY_SHORT[day.getDay()]}</div>
                            <span
                              style={
                                isToday
                                  ? {
                                      background: "#0d6efd",
                                      color: "#fff",
                                      borderRadius: "50%",
                                      display: "inline-block",
                                      width: 26,
                                      height: 26,
                                      lineHeight: "26px",
                                    }
                                  : {}
                              }
                            >
                              {day.getDate()}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* scrollable time body */}
                    <div
                      ref={weekScrollRef}
                      style={{ flex: 1, overflowY: "auto", minHeight: 0 }}
                    >
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "52px repeat(7, 1fr)",
                          position: "relative",
                        }}
                      >
                        {/* time label column */}
                        <div>
                          {WEEK_HOURS.map((h) => (
                            <div
                              key={h}
                              style={{
                                height: WEEK_HOUR_PX,
                                display: "flex",
                                alignItems: "flex-start",
                                justifyContent: "flex-end",
                                paddingRight: 6,
                                paddingTop: 2,
                                fontSize: "0.68rem",
                                color: "var(--bs-secondary-color, #6c757d)",
                                userSelect: "none",
                              }}
                            >
                              {formatHour(h)}
                            </div>
                          ))}
                        </div>

                        {/* day columns */}
                        {weekDays.map((day) => {
                          const key = formatDateKey(day);
                          const isToday = key === todayKey;
                          const isPast = key < todayKey;
                          const dayAppts = appointmentsByDate[key] ?? [];

                          return (
                            <div
                              key={key}
                              className={isPast ? "cal-day-past" : undefined}
                              style={{
                                position: "relative",
                                height: totalHeight,
                                borderLeft:
                                  "1px solid var(--bs-border-color, #dee2e6)",
                              }}
                            >
                              {/* hour grid lines */}
                              {WEEK_HOURS.map((h) => (
                                <div
                                  key={h}
                                  style={{
                                    position: "absolute",
                                    top: (h - WEEK_GRID_START) * WEEK_HOUR_PX,
                                    left: 0,
                                    right: 0,
                                    height: WEEK_HOUR_PX,
                                    borderTop:
                                      "1px solid var(--bs-border-color, #dee2e6)",
                                  }}
                                >
                                  {/* half-hour dashed line */}
                                  <div
                                    style={{
                                      position: "absolute",
                                      top: WEEK_HOUR_PX / 2,
                                      left: 0,
                                      right: 0,
                                      borderTop:
                                        "1px dashed var(--bs-border-color-translucent, rgba(0,0,0,0.1))",
                                    }}
                                  />
                                </div>
                              ))}

                              {/* click-to-add half-hour slots */}
                              {WEEK_HOURS.flatMap((h) =>
                                [0, 1].map((half) => {
                                  const slotMin = h * 60 + half * 30;
                                  const slotTop =
                                    ((slotMin - WEEK_GRID_START * 60) *
                                      WEEK_HOUR_PX) /
                                    60;
                                  const hh = String(h).padStart(2, "0");
                                  const mm = half === 0 ? "00" : "30";
                                  return (
                                    <div
                                      key={`${h}-${half}`}
                                      className="cal-week-slot"
                                      style={{
                                        position: "absolute",
                                        top: slotTop,
                                        height: WEEK_HOUR_PX / 2,
                                        left: 0,
                                        right: 0,
                                        zIndex: 1,
                                      }}
                                      onClick={() =>
                                        openApptModal({
                                          date: key,
                                          time: `${hh}:${mm}`,
                                        })
                                      }
                                    />
                                  );
                                }),
                              )}

                              {/* current-time indicator */}
                              {isToday && showNowLine && (
                                <div
                                  style={{
                                    position: "absolute",
                                    top: nowTop,
                                    left: 0,
                                    right: 0,
                                    borderTop: "2px solid #dc3545",
                                    zIndex: 3,
                                    pointerEvents: "none",
                                  }}
                                >
                                  <div
                                    style={{
                                      position: "absolute",
                                      top: -5,
                                      left: -4,
                                      width: 9,
                                      height: 9,
                                      borderRadius: "50%",
                                      background: "#dc3545",
                                    }}
                                  />
                                </div>
                              )}

                              {/* appointments */}
                              {(() => {
                                const colLayout = computeColumns(dayAppts);
                                return dayAppts.map((appt) => {
                                  const dt = new Date(appt.scheduled_at);
                                  const startMin =
                                    dt.getHours() * 60 + dt.getMinutes();
                                  const top = Math.max(
                                    0,
                                    ((startMin - WEEK_GRID_START * 60) *
                                      WEEK_HOUR_PX) /
                                      60,
                                  );
                                  const rawH =
                                    ((appt.duration_minutes ?? 30) *
                                      WEEK_HOUR_PX) /
                                    60;
                                  const height = Math.max(24, rawH);
                                  const textColor = DARK_TEXT_STATUSES.has(
                                    appt.status,
                                  )
                                    ? "#000"
                                    : "#fff";
                                  const { col, totalCols } = colLayout.get(
                                    appt._id,
                                  );
                                  const pct = 100 / totalCols;
                                  return (
                                    <div
                                      key={appt._id}
                                      role="button"
                                      title={`${patientMap[appt.patient_id]?.name ?? "?"} — ${formatTime(appt.scheduled_at)}`}
                                      style={{
                                        position: "absolute",
                                        top,
                                        height,
                                        left: `calc(${col * pct}% + 1px)`,
                                        width: `calc(${pct}% - 2px)`,
                                        backgroundColor:
                                          STATUS_COLORS[appt.status] ??
                                          "#6c757d",
                                        borderRadius: 4,
                                        padding: "2px 5px",
                                        overflow: "hidden",
                                        cursor: "pointer",
                                        zIndex: 2,
                                        color: textColor,
                                        fontSize: "0.72rem",
                                        lineHeight: 1.25,
                                        userSelect: "none",
                                      }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openApptModal({ id: appt._id });
                                      }}
                                    >
                                      <div
                                        className="fw-semibold"
                                        style={{
                                          whiteSpace: "nowrap",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                        }}
                                      >
                                        {formatTime(appt.scheduled_at)}{" "}
                                        {patientMap[appt.patient_id]?.name ??
                                          "?"}
                                      </div>
                                      {height >= 38 &&
                                        appt.appointment_type && (
                                          <div
                                            style={{
                                              opacity: 0.9,
                                              fontSize: "0.67rem",
                                            }}
                                          >
                                            {TYPE_LABELS[
                                              appt.appointment_type
                                            ] ?? appt.appointment_type}
                                          </div>
                                        )}
                                    </div>
                                  );
                                });
                              })()}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* ── day time-grid ─────────────────────────────── */}
          {calendarMode === "day" &&
            (() => {
              const totalHeight = WEEK_HOURS.length * WEEK_HOUR_PX;
              const now = new Date();
              const nowMin = now.getHours() * 60 + now.getMinutes();
              const nowTop =
                ((nowMin - WEEK_GRID_START * 60) * WEEK_HOUR_PX) / 60;
              const showNowLine =
                nowMin >= WEEK_GRID_START * 60 && nowMin < WEEK_GRID_END * 60;
              const key = formatDateKey(calendarDate);
              const isToday = key === todayKey;
              const isPast = key < todayKey;
              const dayAppts = appointmentsByDate[key] ?? [];

              return (
                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    overflowX: "auto",
                    minHeight: 0,
                  }}
                >
                  <div
                    style={{
                      minWidth: 320,
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      minHeight: 0,
                    }}
                  >
                    {/* scrollable time body */}
                    <div
                      ref={weekScrollRef}
                      style={{ flex: 1, overflowY: "auto", minHeight: 0 }}
                    >
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "52px 1fr",
                          position: "relative",
                        }}
                      >
                        {/* time label column */}
                        <div>
                          {WEEK_HOURS.map((h) => (
                            <div
                              key={h}
                              style={{
                                height: WEEK_HOUR_PX,
                                display: "flex",
                                alignItems: "flex-start",
                                justifyContent: "flex-end",
                                paddingRight: 6,
                                paddingTop: 2,
                                fontSize: "0.68rem",
                                color: "var(--bs-secondary-color, #6c757d)",
                                userSelect: "none",
                              }}
                            >
                              {formatHour(h)}
                            </div>
                          ))}
                        </div>

                        {/* single day column */}
                        <div
                          className={isPast ? "cal-day-past" : undefined}
                          style={{
                            position: "relative",
                            height: totalHeight,
                            borderLeft:
                              "1px solid var(--bs-border-color, #dee2e6)",
                          }}
                        >
                          {/* hour grid lines */}
                          {WEEK_HOURS.map((h) => (
                            <div
                              key={h}
                              style={{
                                position: "absolute",
                                top: (h - WEEK_GRID_START) * WEEK_HOUR_PX,
                                left: 0,
                                right: 0,
                                height: WEEK_HOUR_PX,
                                borderTop:
                                  "1px solid var(--bs-border-color, #dee2e6)",
                              }}
                            >
                              <div
                                style={{
                                  position: "absolute",
                                  top: WEEK_HOUR_PX / 2,
                                  left: 0,
                                  right: 0,
                                  borderTop:
                                    "1px dashed var(--bs-border-color-translucent, rgba(0,0,0,0.1))",
                                }}
                              />
                            </div>
                          ))}

                          {/* click-to-add half-hour slots */}
                          {WEEK_HOURS.flatMap((h) =>
                            [0, 1].map((half) => {
                              const slotMin = h * 60 + half * 30;
                              const slotTop =
                                ((slotMin - WEEK_GRID_START * 60) *
                                  WEEK_HOUR_PX) /
                                60;
                              const hh = String(h).padStart(2, "0");
                              const mm = half === 0 ? "00" : "30";
                              return (
                                <div
                                  key={`${h}-${half}`}
                                  className="cal-week-slot"
                                  style={{
                                    position: "absolute",
                                    top: slotTop,
                                    height: WEEK_HOUR_PX / 2,
                                    left: 0,
                                    right: 0,
                                    zIndex: 1,
                                  }}
                                  onClick={() =>
                                    openApptModal({
                                      date: key,
                                      time: `${hh}:${mm}`,
                                    })
                                  }
                                />
                              );
                            }),
                          )}

                          {/* current-time indicator */}
                          {isToday && showNowLine && (
                            <div
                              style={{
                                position: "absolute",
                                top: nowTop,
                                left: 0,
                                right: 0,
                                borderTop: "2px solid #dc3545",
                                zIndex: 3,
                                pointerEvents: "none",
                              }}
                            >
                              <div
                                style={{
                                  position: "absolute",
                                  top: -5,
                                  left: -4,
                                  width: 9,
                                  height: 9,
                                  borderRadius: "50%",
                                  background: "#dc3545",
                                }}
                              />
                            </div>
                          )}

                          {/* appointments */}
                          {(() => {
                            const colLayout = computeColumns(dayAppts);
                            return dayAppts.map((appt) => {
                              const dt = new Date(appt.scheduled_at);
                              const startMin =
                                dt.getHours() * 60 + dt.getMinutes();
                              const top = Math.max(
                                0,
                                ((startMin - WEEK_GRID_START * 60) *
                                  WEEK_HOUR_PX) /
                                  60,
                              );
                              const rawH =
                                ((appt.duration_minutes ?? 30) * WEEK_HOUR_PX) /
                                60;
                              const height = Math.max(24, rawH);
                              const textColor = DARK_TEXT_STATUSES.has(
                                appt.status,
                              )
                                ? "#000"
                                : "#fff";
                              const { col, totalCols } = colLayout.get(
                                appt._id,
                              );
                              const pct = 100 / totalCols;
                              return (
                                <div
                                  key={appt._id}
                                  role="button"
                                  title={`${patientMap[appt.patient_id]?.name ?? "?"} — ${formatTime(appt.scheduled_at)}`}
                                  style={{
                                    position: "absolute",
                                    top,
                                    height,
                                    left: `calc(${col * pct}% + 1px)`,
                                    width: `calc(${pct}% - 2px)`,
                                    backgroundColor:
                                      STATUS_COLORS[appt.status] ?? "#6c757d",
                                    borderRadius: 4,
                                    padding: "2px 5px",
                                    overflow: "hidden",
                                    cursor: "pointer",
                                    zIndex: 2,
                                    color: textColor,
                                    fontSize: "0.72rem",
                                    lineHeight: 1.25,
                                    userSelect: "none",
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openApptModal({ id: appt._id });
                                  }}
                                >
                                  <div
                                    className="fw-semibold"
                                    style={{
                                      whiteSpace: "nowrap",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                    }}
                                  >
                                    {formatTime(appt.scheduled_at)}{" "}
                                    {patientMap[appt.patient_id]?.name ?? "?"}
                                  </div>
                                  {height >= 38 && appt.appointment_type && (
                                    <div
                                      style={{
                                        opacity: 0.9,
                                        fontSize: "0.67rem",
                                      }}
                                    >
                                      {TYPE_LABELS[appt.appointment_type] ??
                                        appt.appointment_type}
                                    </div>
                                  )}
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
        </div>
      )}

      {/* ── appointment form modal ──────────────────────────────── */}
      <AppointmentFormModal
        show={apptModal.open}
        onClose={() => setApptModal((s) => ({ ...s, open: false }))}
        appointmentId={apptModal.id}
        defaultDate={apptModal.date}
        defaultTime={apptModal.time}
        onSaved={(saved) => {
          setAppointments((prev) => {
            const idx = prev.findIndex((a) => a._id === saved._id);
            return idx >= 0
              ? prev.map((a) => (a._id === saved._id ? saved : a))
              : [...prev, saved];
          });
        }}
        onDeleted={(deletedId) => {
          setAppointments((prev) => prev.filter((a) => a._id !== deletedId));
        }}
      />

      {/* ── confirm modal ──────────────────────────────────────── */}
      {confirm && (
        <ConfirmModal
          show={!!confirm}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant ?? "danger"}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
};

export default AppointmentsPage;

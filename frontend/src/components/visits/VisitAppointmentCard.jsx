import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import * as appointmentsApi from "../../api/appointments.js";
import * as visitsApi from "../../api/visits.js";
import ActionMenu from "../common/ActionMenu.jsx";

// ─── constants (mirrored from AppointmentsPage) ───────────────────────────────

const STATUS_CONFIG = {
  scheduled: { label: "Scheduled" },
  confirmed: { label: "Confirmed" },
  "checked-in": { label: "Checked In" },
  "in-progress": { label: "In Progress" },
  completed: { label: "Completed" },
  cancelled: { label: "Cancelled" },
  "no-show": { label: "No Show" },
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

const SPECIES_LABELS = {
  canine: "Canine",
  feline: "Feline",
  avian: "Avian",
  exotic: "Exotic",
  equine: "Equine",
  other: "Other",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const formatTime = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

// ─── component ────────────────────────────────────────────────────────────────

/**
 * VisitAppointmentCard
 *
 * Props:
 *   appointment   — appointment document
 *   visit         — linked visit document or null
 *   patient       — patient document or null
 *   providerName  — display name string for the assigned provider
 *   isSelected    — boolean — highlights card with blue left border
 *   onClick       — () => void — called when card body area is clicked
 *   onStatusChange — (updatedAppointment) => void — called after a successful status update
 *   onVisitCreated — (visit, updatedAppointment) => void — called after a new visit is created
 */
const VisitAppointmentCard = ({
  appointment,
  visit,
  patient,
  providerName,
  isSelected,
  onClick,
  onStatusChange,
  onVisitCreated,
  onEditAppointment,
}) => {
  const navigate = useNavigate();
  const [actioning, setActioning] = useState(false);

  const { status } = appointment;
  const statusCfg = STATUS_CONFIG[status] ?? {
    label: status,
    badge: "secondary",
  };

  // ── action button logic ────────────────────────────────────────────────────

  const handleCheckIn = async (e) => {
    e.stopPropagation();
    setActioning(true);
    try {
      const res = await appointmentsApi.updateStatus(
        appointment._id,
        "checked-in",
      );
      onStatusChange?.(res.data);
      toast.success("Patient checked in.");
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to check in.");
    } finally {
      setActioning(false);
    }
  };

  const handleStartVisit = async (e) => {
    e.stopPropagation();
    setActioning(true);
    try {
      // Create the visit record
      const visitPayload = {
        patient_id: appointment.patient_id,
        appointment_id: appointment._id,
        location_id: appointment.location_id,
        provider_id: appointment.provider_id,
        visit_date: new Date().toISOString(),
      };
      const visitRes = await visitsApi.create(visitPayload);
      const newVisit = visitRes.data;

      // Advance the appointment to in-progress
      const apptRes = await appointmentsApi.updateStatus(
        appointment._id,
        "in-progress",
      );

      onVisitCreated?.(newVisit, apptRes.data);
      toast.success("Visit started.");
      navigate(`/admin/visits/${newVisit._id}`);
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to start visit.");
    } finally {
      setActioning(false);
    }
  };

  const handleOpenVisit = (e) => {
    e.stopPropagation();
    if (visit) navigate(`/admin/visits/${visit._id}`);
  };

  const renderActionButton = () => {
    if (["cancelled", "no-show"].includes(status)) return null;

    if (visit) {
      return visit.status === "completed" ? (
        <button
          type="button"
          className="btn btn-sm btn-outline-primary"
          onClick={handleOpenVisit}
          disabled={actioning}
        >
          <i className="bi bi-clipboard2-check me-1" aria-hidden="true" />
          View Visit
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={handleOpenVisit}
          disabled={actioning}
        >
          <i className="bi bi-clipboard2-pulse me-1" aria-hidden="true" />
          Open Visit
        </button>
      );
    }

    if (status === "checked-in") {
      return (
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={handleStartVisit}
          disabled={actioning}
        >
          {actioning ? (
            <span
              className="spinner-border spinner-border-sm me-1"
              role="status"
              aria-hidden="true"
            />
          ) : (
            <i className="bi bi-play-circle me-1" aria-hidden="true" />
          )}
          Start Visit
        </button>
      );
    }

    if (["scheduled", "confirmed"].includes(status)) {
      return (
        <button
          type="button"
          className="btn btn-sm btn-outline-primary"
          onClick={handleCheckIn}
          disabled={actioning}
        >
          {actioning ? (
            <span
              className="spinner-border spinner-border-sm me-1"
              role="status"
              aria-hidden="true"
            />
          ) : (
            <i className="bi bi-box-arrow-in-right me-1" aria-hidden="true" />
          )}
          Check In
        </button>
      );
    }

    return null;
  };

  // ── action menu items ──────────────────────────────────────────────────────

  const ALL_STATUSES = [
    { value: "scheduled", label: "Scheduled" },
    { value: "confirmed", label: "Confirmed" },
    { value: "checked-in", label: "Checked In" },
    { value: "in-progress", label: "In Progress" },
    { value: "completed", label: "Completed" },
    { type: "divider" },
    { value: "no-show", label: "No Show", variant: "danger" },
    { value: "cancelled", label: "Cancelled", variant: "danger" },
  ];

  const buildMenuItems = () => {
    const items = [];

    items.push({
      label: "Edit Appointment",
      onClick: () =>
        onEditAppointment
          ? onEditAppointment(appointment._id)
          : navigate(`/admin/appointments/${appointment._id}`),
    });

    items.push({ type: "divider" });
    items.push({
      type: "submenu",
      label: "Change Status",
      items: ALL_STATUSES.map((s) =>
        s.type === "divider"
          ? { type: "divider" }
          : {
              label: s.label,
              variant: s.variant,
              onClick: async () => {
                try {
                  const r = await appointmentsApi.updateStatus(
                    appointment._id,
                    s.value,
                  );
                  onStatusChange?.(r.data);
                  toast.success(`Status changed to ${s.label}.`);
                } catch {
                  toast.error("Failed to update status.");
                }
              },
            },
      ),
    });

    if (visit) {
      items.push({ type: "divider" });
      items.push({
        label:
          visit.status === "completed" ? "View Visit Note" : "Open Visit Note",
        onClick: () => navigate(`/admin/visits/${visit._id}`),
      });
    }

    return items;
  };

  // ── render ────────────────────────────────────────────────────────────────

  return (
    <div
      className={`card mb-2 visit-appt-card${isSelected ? " selected" : ""}`}
      style={{
        cursor: "pointer",
        borderLeft: `4px solid ${STATUS_COLORS[status] ?? "#6c757d"}`,
        transition: "background-color 0.15s",
        backgroundColor: isSelected ? "rgba(13,110,253,0.06)" : undefined,
      }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onClick?.()}
      aria-pressed={isSelected}
    >
      <div className="card-body py-2 px-3">
        {/* ── header row ── */}
        <div className="d-flex align-items-start justify-content-between gap-2 mb-1">
          <div
            className="fw-semibold text-truncate"
            style={{ maxWidth: "75%" }}
          >
            {patient?.name ?? "Unknown Patient"}
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <ActionMenu
              ariaLabel="Appointment actions"
              items={buildMenuItems()}
            />
          </div>
        </div>

        {/* ── patient info row ── */}
        {patient && (
          <div className="small text-secondary mb-1">
            <i className="bi bi-heart-pulse me-1" aria-hidden="true" />
            {[
              SPECIES_LABELS[patient.species] ?? patient.species,
              patient.breed,
              patient.sex
                ? patient.sex.charAt(0).toUpperCase() + patient.sex.slice(1)
                : null,
              patient.is_altered ? "Altered" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
        )}

        {/* ── appointment info ── */}
        <div className="small text-secondary mb-1">
          <i
            className="bi bi-calendar2-check text-primary me-1"
            aria-hidden="true"
          />
          {TYPE_LABELS[appointment.appointment_type] ?? "Appointment"}
          {" · "}
          {formatTime(appointment.scheduled_at)}
          {appointment.duration_minutes
            ? ` · ${appointment.duration_minutes} min`
            : ""}
          {" · "}
          <span
            style={{
              color: STATUS_COLORS[status] ?? "#6c757d",
              fontWeight: 600,
            }}
          >
            {statusCfg.label}
          </span>
        </div>

        {/* ── provider + reason ── */}
        {providerName && (
          <div className="small text-secondary mb-1">
            <i className="bi bi-person me-1" aria-hidden="true" />
            {providerName}
          </div>
        )}
        {appointment.reason && (
          <div
            className="small text-secondary text-truncate mb-2"
            title={appointment.reason}
          >
            <i className="bi bi-chat-text me-1" aria-hidden="true" />
            {appointment.reason}
          </div>
        )}

        {/* ── bottom row: visit status + action ── */}
        <div className="d-flex align-items-center justify-content-between gap-2 mt-1">
          <div>
            {visit && (
              <span
                className="small fw-semibold"
                style={{
                  color: visit.status === "completed" ? "#198754" : "#fd7e14",
                }}
              >
                <i className="bi bi-clipboard2-pulse me-1" aria-hidden="true" />
                {visit.status === "completed" ? "Completed" : "In Progress"}
              </span>
            )}
          </div>
          {renderActionButton()}
        </div>
      </div>
    </div>
  );
};

export default VisitAppointmentCard;

// ─── constants (mirrored from AppointmentsPage) ───────────────────────────────

const STATUS_CONFIG = {
  scheduled: { label: "Scheduled" },
  confirmed: { label: "Confirmed" },
  "checked-in": { label: "Checked In" },
  "being-seen": { label: "Being Seen" },
  "checked-out": { label: "Checked Out" },
  cancelled: { label: "Cancelled" },
  "no-show": { label: "No Show" },
};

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
 *   appointment    — appointment document
 *   visit          — linked visit document or null
 *   patient        — patient document or null
 *   providerName   — display name string for the assigned provider
 *   providerPerson — person document for the provider (for avatar), or null
 *   isSelected     — boolean — highlights card with blue left border
 *   onClick        — () => void — called when card body area is clicked
 *   onStatusChange — (updatedAppointment) => void — called after a successful status update
 *   onVisitCreated — (visit, updatedAppointment) => void — called after a new visit is created
 */
const VisitAppointmentCard = ({
  appointment,
  visit,
  patient,
  providerName,
  providerPerson = null,
  isSelected,
  onClick,
}) => {
  const { status } = appointment;
  const statusCfg = STATUS_CONFIG[status] ?? {
    label: status,
    badge: "secondary",
  };

  // ── render ────────────────────────────────────────────────────────────────

  const isCancelled = status === "cancelled";
  const isNoShow = status === "no-show";
  const isDimmed = isCancelled || isNoShow;

  const dimmedStyle = isCancelled
    ? {
        backgroundColor: "#f8f9fa",
        borderLeftColor: STATUS_COLORS["cancelled"],
        opacity: 0.75,
      }
    : isNoShow
      ? {
          backgroundColor: "#fff5f5",
          borderLeftColor: STATUS_COLORS["no-show"],
          opacity: 0.8,
        }
      : {};

  return (
    <div
      className={`card mb-2 visit-appt-card${isSelected ? " selected" : ""}`}
      style={{
        cursor: "pointer",
        borderLeft: "4px solid #6f42c1",
        transition: "background-color 0.15s",
        backgroundColor: isSelected ? "rgba(13,110,253,0.06)" : undefined,
        ...dimmedStyle,
      }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onClick?.()}
      aria-pressed={isSelected}
    >
      <div className="card-body py-2 px-3">
        {/* ── header row ── */}
        <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
          <div className="d-flex align-items-center gap-2 min-w-0">
            {/* Patient photo circle */}
            <div
              className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 overflow-hidden"
              style={{
                width: 36,
                height: 36,
                background: patient?.photo_url
                  ? "transparent"
                  : "rgba(98,89,202,0.45)",
              }}
              aria-hidden="true"
            >
              {patient?.photo_url ? (
                <img
                  src={patient.photo_url}
                  alt=""
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <i
                  className="bi bi-paw-fill text-white"
                  style={{ fontSize: "0.85rem" }}
                />
              )}
            </div>
            <div
              className="fw-semibold text-truncate"
              style={{
                maxWidth: "75%",
                textDecoration: isDimmed ? "line-through" : "none",
              }}
            >
              {patient?.name ?? "Unknown Patient"}
            </div>
          </div>
        </div>

        {/* ── patient info row ── */}
        {patient && (
          <div className="small mb-1">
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
        <div className="small mb-1">
          <i className="bi bi-calendar2-check me-1" aria-hidden="true" />
          {TYPE_LABELS[appointment.appointment_type] ?? "Appointment"}
          {" · "}
          {formatTime(appointment.scheduled_at)}
          {appointment.duration_minutes
            ? ` · ${appointment.duration_minutes} min`
            : ""}
          {" · "}
          <span style={{ fontWeight: 600 }}>{statusCfg.label}</span>
        </div>

        {/* ── provider + reason ── */}
        {providerName && (
          <div className="d-flex align-items-center gap-2 small mb-1">
            <div
              className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 overflow-hidden"
              style={{
                width: 22,
                height: 22,
                background: providerPerson?.avatar_url
                  ? "transparent"
                  : "rgba(98,89,202,0.45)",
              }}
              aria-hidden="true"
            >
              {providerPerson?.avatar_url ? (
                <img
                  src={providerPerson.avatar_url}
                  alt=""
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <i
                  className="bi bi-person-fill text-white"
                  style={{ fontSize: "0.65rem" }}
                />
              )}
            </div>
            {providerName}
          </div>
        )}
        {appointment.reason && (
          <div className="small text-truncate mb-2" title={appointment.reason}>
            <i className="bi bi-chat-text me-1" aria-hidden="true" />
            {appointment.reason}
          </div>
        )}
      </div>
    </div>
  );
};

export default VisitAppointmentCard;

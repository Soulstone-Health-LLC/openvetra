// ─── constants ────────────────────────────────────────────────────────────────

const VISIT_STATUS_COLORS = {
  "in-progress": "#fd7e14",
  completed: "#198754",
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
 * VisitWalkInCard
 *
 * Displays a walk-in visit (a visit with no linked appointment) in the Visits
 * landing page left column.
 *
 * Props:
 *   visit        — visit document
 *   patient      — patient document or null
 *   providerName — display name string for the attending provider
 *   isSelected   — boolean — highlights card with colored left border + tint
 *   onClick      — () => void — called when the card body is clicked
 */
const VisitWalkInCard = ({
  visit,
  patient,
  providerName,
  isSelected,
  onClick,
}) => {
  const isInProgress = visit.status === "in-progress";

  return (
    <div
      className="card mb-2"
      style={{
        cursor: "pointer",
        borderLeft: "4px solid #6f42c1",
        backgroundColor: isSelected ? "rgba(13,110,253,0.06)" : undefined,
        transition: "background-color 0.15s",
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

        {/* ── no appointment notice ── */}
        <div className="small fst-italic mb-1">
          <i className="bi bi-person-walking me-1" aria-hidden="true" />
          Walk-in · {formatTime(visit.visit_date)}
        </div>

        {/* ── provider ── */}
        {providerName && (
          <div className="small mb-1">
            <i className="bi bi-person me-1" aria-hidden="true" />
            {providerName}
          </div>
        )}

        {/* ── chief complaint (if set) ── */}
        {visit.chief_complaint && (
          <div
            className="small text-truncate mb-2"
            title={visit.chief_complaint}
          >
            <i className="bi bi-chat-text me-1" aria-hidden="true" />
            {visit.chief_complaint}
          </div>
        )}
      </div>
    </div>
  );
};

export default VisitWalkInCard;

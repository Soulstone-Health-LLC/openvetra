import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";

// ─── helpers ──────────────────────────────────────────────────────────────────

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

const computeAge = (patient) => {
  if (patient.is_deceased && !patient.deceased_date) return null;

  if (patient.date_of_birth) {
    const dob = new Date(patient.date_of_birth);
    const asOf = patient.is_deceased ? new Date(patient.deceased_date) : new Date();
    const months =
      (asOf.getFullYear() - dob.getFullYear()) * 12 +
      (asOf.getMonth() - dob.getMonth());
    if (months < 1) return "< 1 month";
    if (months < 12) return `${months} mo`;
    const years = Math.floor(months / 12);
    const rem = months % 12;
    return rem > 0 ? `${years} yr ${rem} mo` : `${years} yr`;
  }
  if (patient.approximate_age) return patient.approximate_age;
  return null;
};

const computeSexLabel = (patient) => {
  const s = patient.sex;
  if (!s || s === "unknown") return null;
  if (s === "male") return patient.is_altered ? "Neutered Male" : "Intact Male";
  if (s === "female")
    return patient.is_altered ? "Spayed Female" : "Intact Female";
  return null;
};

// ─── component ────────────────────────────────────────────────────────────────

/**
 * PatientCard — reusable patient header card.
 *
 * Props:
 *   patient        {object}        – patient document (required)
 *   primaryClient  {object|null}   – { _id, name } of the guarantor/primary owner
 *   additionalCount {number}       – count of additional associated clients
 *   locationName   {string|null}   – pre-resolved location display name
 *   onMarkDeceased {function|null} – callback to mark the patient as deceased
 *   actioning      {boolean}       – disables action buttons while in flight
 */
const PatientCard = ({
  patient,
  primaryClient,
  additionalCount = 0,
  locationName,
  onMarkDeceased = null,
  onToggleActive = null,
  actioning = false,
}) => {
  const patientId = patient._id;
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  const speciesBreed = [capitalize(patient.species), patient.breed]
    .filter(Boolean)
    .join(" · ");

  const subtitle = [speciesBreed, computeAge(patient), computeSexLabel(patient)]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="card mb-4">
      <div className="card-body">
        <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap">
          <div>
            <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
              <h1 className="h3 mb-0">
                <Link to={`/admin/patients/${patientId}`} className="btn-link">
                  {patient.name}
                </Link>
              </h1>
              {patient.is_deceased && (
                <span className="badge bg-secondary">
                  Deceased
                  {patient.deceased_date && (
                    <span className="fw-normal ms-1">
                      &middot; {new Date(patient.deceased_date).toLocaleDateString()}
                    </span>
                  )}
                </span>
              )}
              {patient.is_active === false && !patient.is_deceased && (
                <span className="badge bg-secondary">Inactive</span>
              )}
            </div>
            {subtitle && <div className="mb-2">{subtitle}</div>}
            <div className="d-flex gap-4 flex-wrap small">
              <span>
                <i className="bi bi-person me-1" aria-hidden="true" />
                {primaryClient ? (
                  <>
                    <Link
                      to={`/admin/clients/${primaryClient._id}`}
                      className="btn-link"
                    >
                      {primaryClient.name}
                    </Link>
                    {additionalCount > 0 && (
                      <span className="text-muted ms-1">
                        +{additionalCount} more
                      </span>
                    )}
                  </>
                ) : (
                  "No client linked"
                )}
              </span>
              <span>
                <i className="bi bi-geo-alt me-1" aria-hidden="true" />
                {locationName ?? "No location"}
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="d-flex gap-2 flex-shrink-0">
            <Link
              to={`/admin/patients/${patientId}/edit`}
              className="btn btn-sm btn-primary btn-min-w"
            >
              <i className="bi bi-pencil me-1" />
              Edit
            </Link>
            {(onMarkDeceased || onToggleActive) && (
              <div className="dropdown" ref={dropdownRef}>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  aria-label="More actions"
                  disabled={actioning}
                >
                  <i className="bi bi-three-dots-vertical" aria-hidden="true" />
                </button>
                <ul
                  className={`dropdown-menu dropdown-menu-end dropdown-menu-light${menuOpen ? " show" : ""}`}
                  style={{ top: "100%", right: 0, left: "auto" }}
                >
                  {patient.is_deceased ? (
                    <li>
                      <button
                        type="button"
                        className="dropdown-item text-success"
                        onClick={() => { setMenuOpen(false); onMarkDeceased(); }}
                        disabled={actioning}
                      >
                        Mark as Alive
                      </button>
                    </li>
                  ) : (
                    <>
                      {onToggleActive && (
                        <li>
                          <button
                            type="button"
                            className="dropdown-item"
                            onClick={() => { setMenuOpen(false); onToggleActive(); }}
                            disabled={actioning}
                          >
                            {patient.is_active === false ? "Mark as Active" : "Mark as Inactive"}
                          </button>
                        </li>
                      )}
                      {onMarkDeceased && onToggleActive && (
                        <li><hr className="dropdown-divider" /></li>
                      )}
                      {onMarkDeceased && (
                        <li>
                          <button
                            type="button"
                            className="dropdown-item text-danger"
                            onClick={() => { setMenuOpen(false); onMarkDeceased(); }}
                            disabled={actioning}
                          >
                            Mark as Deceased
                          </button>
                        </li>
                      )}
                    </>
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientCard;

import { Link } from "react-router-dom";
import ActionMenu from "./ActionMenu.jsx";

// ─── helpers ──────────────────────────────────────────────────────────────────

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

const computeAge = (patient) => {
  if (patient.is_deceased && !patient.deceased_date) return null;

  if (patient.date_of_birth) {
    const dob = new Date(patient.date_of_birth);
    const asOf = patient.is_deceased
      ? new Date(patient.deceased_date)
      : new Date();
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
  className = "mb-4",
}) => {
  const patientId = patient._id;

  const speciesBreed = [capitalize(patient.species), patient.breed]
    .filter(Boolean)
    .join(" · ");

  const subtitle = [speciesBreed, computeAge(patient), computeSexLabel(patient)]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className={`card ${className}`}>
      <div className="card-body">
        <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap">
          <div className="d-flex align-items-start gap-3">
            {/* Patient photo circle */}
            <div
              className="rounded-circle flex-shrink-0 overflow-hidden d-flex align-items-center justify-content-center"
              style={{
                width: 64,
                height: 64,
                background: patient.photo_url
                  ? "transparent"
                  : "rgba(98,89,202,0.45)",
              }}
              aria-hidden="true"
            >
              {patient.photo_url ? (
                <img
                  src={patient.photo_url}
                  alt=""
                  style={{ width: 64, height: 64, objectFit: "cover" }}
                />
              ) : (
                <i
                  className="bi bi-paw-fill text-white"
                  style={{ fontSize: "1.6rem" }}
                />
              )}
            </div>
            <div>
              <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                <h1 className="h3 mb-0">
                  <Link
                    to={`/admin/patients/${patientId}`}
                    className="btn-link"
                  >
                    {patient.name}
                  </Link>
                </h1>
                {patient.is_deceased && (
                  <span className="badge bg-secondary">
                    Deceased
                    {patient.deceased_date && (
                      <span className="fw-normal ms-1">
                        &middot;{" "}
                        {new Date(patient.deceased_date).toLocaleDateString()}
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
          </div>

          {/* Action buttons */}
          <div className="d-flex gap-2 flex-shrink-0">
            <Link
              to={`/admin/ledger/statement/patient/${patientId}`}
              className="btn btn-sm btn-outline-secondary btn-min-w"
            >
              <i className="bi bi-file-earmark-text me-1" aria-hidden="true" />
              Statement
            </Link>
            <Link
              to={`/admin/patients/${patientId}/edit`}
              className="btn btn-sm btn-primary btn-min-w"
            >
              <i className="bi bi-pencil me-1" />
              Edit
            </Link>
            {(onMarkDeceased || onToggleActive) && (
              <ActionMenu
                ariaLabel="More actions"
                disabled={actioning}
                items={
                  patient.is_deceased
                    ? [
                        {
                          label: "Mark as Alive",
                          onClick: onMarkDeceased,
                          variant: "success",
                        },
                      ]
                    : [
                        ...(onToggleActive
                          ? [
                              {
                                label:
                                  patient.is_active === false
                                    ? "Mark as Active"
                                    : "Mark as Inactive",
                                onClick: onToggleActive,
                              },
                            ]
                          : []),
                        ...(onMarkDeceased && onToggleActive
                          ? [{ type: "divider" }]
                          : []),
                        ...(onMarkDeceased
                          ? [
                              {
                                label: "Mark as Deceased",
                                onClick: onMarkDeceased,
                                variant: "danger",
                              },
                            ]
                          : []),
                      ]
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientCard;

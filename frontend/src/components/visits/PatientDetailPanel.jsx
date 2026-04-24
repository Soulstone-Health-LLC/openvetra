import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import * as appointmentsApi from "../../api/appointments.js";
import * as visitsApi from "../../api/visits.js";
import * as diagnosesApi from "../../api/diagnoses.js";
import * as prescriptionsApi from "../../api/prescriptions.js";
import * as vaccinationsApi from "../../api/vaccinations.js";
import * as labOrdersApi from "../../api/labOrders.js";
import * as servicesApi from "../../api/services.js";
import ActionMenu from "../common/ActionMenu.jsx";

// ─── helpers ──────────────────────────────────────────────────────────────────

const formatDate = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const fmtDateTime = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const computeAge = (dob) => {
  if (!dob) return null;
  const birth = new Date(dob);
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) years--;
  if (years < 1) {
    const months =
      (now.getFullYear() - birth.getFullYear()) * 12 +
      now.getMonth() -
      birth.getMonth();
    return months <= 1 ? "< 1 month" : `${months} months`;
  }
  return `${years} yr${years !== 1 ? "s" : ""}`;
};

const TYPE_LABELS = {
  wellness: "Wellness",
  sick: "Sick",
  surgery: "Surgery",
  dental: "Dental",
  "follow-up": "Follow-up",
  vaccine: "Vaccine",
  other: "Other",
};

const STATUS_LABELS = {
  scheduled: "Scheduled",
  confirmed: "Confirmed",
  "checked-in": "Checked In",
  "being-seen": "Being Seen",
  "checked-out": "Checked Out",
  cancelled: "Cancelled",
  "no-show": "No Show",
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

const formatTime = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const SPECIES_LABELS = {
  canine: "Canine",
  feline: "Feline",
  avian: "Avian",
  exotic: "Exotic",
  equine: "Equine",
  other: "Other",
};

// ─── main component ────────────────────────────────────────────────────────────

/**
 * PatientDetailPanel
 *
 * Displays a patient's clinical overview when an appointment is selected on the
 * Visits landing page.
 *
 * Props:
 *   patient     — patient document (required)
 *   client      — client document or null
 *   appointment — selected appointment document (for action button context)
 *   visit       — linked visit document or null
 */
const PatientDetailPanel = ({
  patient,
  client,
  appointment,
  providerName,
  providerPerson = null,
  renderingProviderName,
  renderingProviderPerson = null,
  visit,
  visitsLoading = false,
  onStatusChange,
  onEditAppointment,
}) => {
  const navigate = useNavigate();

  // ── clinical data ─────────────────────────────────────────────────────
  const [diagnoses, setDiagnoses] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [vaccinations, setVaccinations] = useState([]);
  const [labOrders, setLabOrders] = useState([]);
  const [services, setServices] = useState([]);

  useEffect(() => {
    if (!visit?._id) {
      setDiagnoses([]);
      setPrescriptions([]);
      setVaccinations([]);
      setLabOrders([]);
      setServices([]);
      return;
    }
    let cancelled = false;
    Promise.all([
      diagnosesApi.getByVisit(visit._id),
      prescriptionsApi.getByVisit(visit._id),
      vaccinationsApi.getByVisit(visit._id),
      labOrdersApi.getByVisit(visit._id),
      servicesApi.getByVisit(visit._id),
    ])
      .then(([dxRes, rxRes, vaccRes, labRes, svcRes]) => {
        if (cancelled) return;
        setDiagnoses(dxRes.data ?? []);
        setPrescriptions(rxRes.data ?? []);
        setVaccinations(vaccRes.data ?? []);
        setLabOrders(labRes.data ?? []);
        setServices(svcRes.data ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [visit?._id]);

  // ── action menu ──────────────────────────────────────────────────────
  const ALL_STATUSES = [
    { value: "scheduled", label: "Scheduled" },
    { value: "confirmed", label: "Confirmed" },
    { value: "checked-in", label: "Checked In" },
    { value: "being-seen", label: "Being Seen" },
    { value: "checked-out", label: "Checked Out" },
    { type: "divider" },
    { value: "no-show", label: "No Show", variant: "danger" },
    { value: "cancelled", label: "Cancelled", variant: "danger" },
  ];

  const buildMenuItems = () => {
    const items = [];

    if (appointment) {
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
    }

    if (visit) {
      if (items.length > 0) items.push({ type: "divider" });
      items.push({
        label:
          visit.status === "signed-off" ? "View Visit Note" : "Open Visit Note",
        onClick: () => navigate(`/admin/visits/${visit._id}`),
      });
    }

    return items;
  };

  const menuItems = buildMenuItems();

  const [openingVisit, setOpeningVisit] = useState(false);

  const handleOpenVisit = async () => {
    if (visit) {
      navigate(`/admin/visits/${visit._id}`);
      return;
    }
    if (!appointment) return;
    setOpeningVisit(true);
    try {
      const visitPayload = {
        patient_id: appointment.patient_id,
        appointment_id: appointment._id,
        location_id: appointment.location_id,
        rendering_provider_id: appointment.provider_id,
        visit_date: new Date().toISOString(),
        status: "in-progress",
      };
      const visitRes = await visitsApi.create(visitPayload);
      const newVisit = visitRes.data;
      const apptRes = await appointmentsApi.updateStatus(
        appointment._id,
        "being-seen",
      );
      onStatusChange?.(apptRes.data);
      toast.success("Visit started.");
      navigate(`/admin/visits/${newVisit._id}`);
    } catch {
      toast.error("Failed to start visit.");
    } finally {
      setOpeningVisit(false);
    }
  };

  const handleCheckIn = async () => {
    try {
      const r = await appointmentsApi.updateStatus(
        appointment._id,
        "checked-in",
      );
      onStatusChange?.(r.data);
      toast.success("Patient checked in.");
    } catch {
      toast.error("Failed to check in.");
    }
  };

  const showCheckIn =
    appointment && ["scheduled", "confirmed"].includes(appointment.status);

  if (!patient) {
    return (
      <div className="card h-100 d-flex align-items-center justify-content-center text-secondary p-5">
        <i className="bi bi-arrow-left-circle fs-2 mb-3" aria-hidden="true" />
        <p className="mb-0">Select an appointment to view patient details.</p>
      </div>
    );
  }

  const age = computeAge(patient.date_of_birth);

  return (
    <div
      className="card h-100"
      style={{
        display: "grid",
        gridTemplateRows: "auto 1fr",
        overflow: "hidden",
        minHeight: 0,
      }}
    >
      {/* ── patient header ─────────────────────────────────────── */}
      <div className="card-body border-bottom pb-3">
        <div className="d-flex align-items-start justify-content-between gap-2">
          <div className="d-flex align-items-start gap-3 min-w-0 flex-grow-1">
            {/* Patient photo circle */}
            <div
              className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 overflow-hidden"
              style={{
                width: 52,
                height: 52,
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
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <i
                  className="bi bi-paw-fill text-white"
                  style={{ fontSize: "1.3rem" }}
                />
              )}
            </div>
            <div className="min-w-0 flex-grow-1">
              <h2 className="h5 mb-1 fw-bold">
                <Link
                  to={`/admin/patients/${patient._id}`}
                  className="btn btn-link p-0 h5 fw-bold text-start text-decoration-none"
                  onClick={(e) => e.stopPropagation()}
                >
                  {patient.name}
                </Link>
                {patient.is_deceased && (
                  <span
                    className="badge text-bg-dark ms-2 fw-normal"
                    style={{ fontSize: "0.7rem" }}
                  >
                    Deceased
                  </span>
                )}
              </h2>
              <div className="small mb-2" style={{ color: "#212529" }}>
                <i className="bi bi-heart-pulse me-1" aria-hidden="true" />
                {[
                  SPECIES_LABELS[patient.species] ?? patient.species,
                  patient.breed,
                  patient.sex && patient.sex !== "unknown"
                    ? patient.sex.charAt(0).toUpperCase() + patient.sex.slice(1)
                    : null,
                  patient.is_altered ? "Altered" : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
              <div className="small" style={{ color: "#212529" }}>
                {client && (
                  <span className="me-3">
                    <i className="bi bi-person me-1" aria-hidden="true" />
                    {client.first_name} {client.last_name}
                  </span>
                )}
                {age && (
                  <span className="me-3">
                    <i className="bi bi-cake me-1" aria-hidden="true" />
                    {age}
                    {patient.date_of_birth && (
                      <span
                        className="ms-1 text-secondary"
                        style={{ fontSize: "0.78em" }}
                      >
                        ({formatDate(patient.date_of_birth)})
                      </span>
                    )}
                  </span>
                )}
                {!age && patient.approximate_age && (
                  <span className="me-3">
                    <i className="bi bi-cake me-1" aria-hidden="true" />~
                    {patient.approximate_age}
                  </span>
                )}
                {patient.microchip_number && (
                  <span>
                    <i className="bi bi-cpu me-1" aria-hidden="true" />
                    {patient.microchip_number}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="d-flex align-items-center gap-2 flex-shrink-0 align-self-start">
            {showCheckIn && (
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={handleCheckIn}
              >
                <i
                  className="bi bi-box-arrow-in-right me-1"
                  aria-hidden="true"
                />
                Check In
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={handleOpenVisit}
              disabled={openingVisit || (visitsLoading && !visit)}
            >
              {openingVisit ? (
                <span
                  className="spinner-border spinner-border-sm me-1"
                  role="status"
                  aria-hidden="true"
                />
              ) : (
                <i className="bi bi-clipboard2-pulse me-1" aria-hidden="true" />
              )}
              Open Visit
            </button>
            {menuItems.length > 0 && (
              <ActionMenu
                ariaLabel="Appointment/visit actions"
                items={menuItems}
              />
            )}
          </div>
        </div>
      </div>

      <div className="p-3" style={{ overflowY: "auto" }}>
        {appointment && (
          <div className="card mb-3">
            <div className="card-header d-flex align-items-center py-2">
              <span className="fw-semibold">
                <i className="bi bi-calendar2-check me-2" aria-hidden="true" />
                Appointment
                <span
                  className="badge ms-2"
                  style={{
                    backgroundColor:
                      STATUS_COLORS[appointment.status] ?? "#6c757d",
                    color: DARK_TEXT_STATUSES.has(appointment.status)
                      ? "#000"
                      : "#fff",
                  }}
                >
                  {STATUS_LABELS[appointment.status] ?? appointment.status}
                </span>
              </span>
            </div>
            <div className="card-body py-2 px-3">
              <dl className="row g-1 mb-0 small">
                {appointment.scheduled_at && (
                  <>
                    <dt className="col-sm-5 fw-semibold">Time</dt>
                    <dd className="col-sm-7 mb-0">
                      {formatTime(appointment.scheduled_at)}
                    </dd>
                  </>
                )}
                {appointment.appointment_type && (
                  <>
                    <dt className="col-sm-5 fw-semibold">Type</dt>
                    <dd className="col-sm-7 mb-0">
                      {TYPE_LABELS[appointment.appointment_type] ??
                        appointment.appointment_type}
                    </dd>
                  </>
                )}
                {appointment.duration_minutes && (
                  <>
                    <dt className="col-sm-5 fw-semibold">Duration</dt>
                    <dd className="col-sm-7 mb-0">
                      {appointment.duration_minutes} min
                    </dd>
                  </>
                )}
                {providerName && (
                  <>
                    <dt className="col-sm-5 fw-semibold">Provider</dt>
                    <dd className="col-sm-7 mb-0">
                      <div className="d-flex align-items-center gap-2">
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
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                              }}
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
                    </dd>
                  </>
                )}
                {appointment.reason && (
                  <>
                    <dt className="col-sm-5 fw-semibold">Reason</dt>
                    <dd className="col-sm-7 mb-0">{appointment.reason}</dd>
                  </>
                )}
              </dl>
            </div>
          </div>
        )}

        {visit && (
          <div className="card mb-3">
            <div className="card-header d-flex align-items-center py-2">
              <span className="fw-semibold">
                <i className="bi bi-clipboard2-pulse me-2" aria-hidden="true" />
                Visit
                <span
                  className="badge ms-2"
                  style={{
                    backgroundColor:
                      visit.status === "signed-off" ? "#198754" : "#fd7e14",
                    color: "#fff",
                  }}
                >
                  {visit.status === "signed-off" ? "Signed Off" : "In Progress"}
                </span>
              </span>
            </div>
            <div className="card-body py-2 px-3">
              <dl className="row g-1 mb-0 small">
                <dt className="col-sm-5 fw-semibold">Date Created</dt>
                <dd className="col-sm-7 mb-0">
                  {formatDate(visit.visit_date)}
                </dd>
                {visit.updatedAt && (
                  <>
                    <dt className="col-sm-5 fw-semibold">Last Updated</dt>
                    <dd className="col-sm-7 mb-0">
                      {fmtDateTime(visit.updatedAt)}
                    </dd>
                  </>
                )}
                {renderingProviderName && (
                  <>
                    <dt className="col-sm-5 fw-semibold">Rendering Provider</dt>
                    <dd className="col-sm-7 mb-0">
                      <div className="d-flex align-items-center gap-2">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 overflow-hidden"
                          style={{
                            width: 22,
                            height: 22,
                            background: renderingProviderPerson?.avatar_url
                              ? "transparent"
                              : "rgba(98,89,202,0.45)",
                          }}
                          aria-hidden="true"
                        >
                          {renderingProviderPerson?.avatar_url ? (
                            <img
                              src={renderingProviderPerson.avatar_url}
                              alt=""
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                              }}
                            />
                          ) : (
                            <i
                              className="bi bi-person-fill text-white"
                              style={{ fontSize: "0.65rem" }}
                            />
                          )}
                        </div>
                        {renderingProviderName}
                      </div>
                    </dd>
                  </>
                )}
              </dl>
            </div>
          </div>
        )}

        {visit && (
          <div className="card mb-3">
            <div className="card-header d-flex align-items-center py-2">
              <span className="fw-semibold">
                <i className="bi bi-heart-pulse me-2" aria-hidden="true" />
                Vitals
              </span>
            </div>
            <div className="card-body py-2 px-3">
              {!visit.chief_complaint &&
              visit.weight_kg == null &&
              visit.temperature_c == null &&
              visit.heart_rate_bpm == null &&
              visit.respiratory_rate == null ? (
                <p className="text-secondary small fst-italic mb-0">
                  No vitals recorded yet.
                </p>
              ) : (
                <dl className="row g-1 mb-0 small">
                  {visit.chief_complaint && (
                    <>
                      <dt className="col-sm-5 fw-semibold">Chief Complaint</dt>
                      <dd className="col-sm-7 mb-0">{visit.chief_complaint}</dd>
                    </>
                  )}
                  {visit.weight_kg != null && (
                    <>
                      <dt className="col-sm-5 fw-semibold">Weight</dt>
                      <dd className="col-sm-7 mb-0">{visit.weight_kg} kg</dd>
                    </>
                  )}
                  {visit.temperature_c != null && (
                    <>
                      <dt className="col-sm-5 fw-semibold">Temp</dt>
                      <dd className="col-sm-7 mb-0">
                        {visit.temperature_c} °C
                      </dd>
                    </>
                  )}
                  {visit.heart_rate_bpm != null && (
                    <>
                      <dt className="col-sm-5 fw-semibold">Heart Rate</dt>
                      <dd className="col-sm-7 mb-0">
                        {visit.heart_rate_bpm} bpm
                      </dd>
                    </>
                  )}
                  {visit.respiratory_rate != null && (
                    <>
                      <dt className="col-sm-5 fw-semibold">Resp Rate</dt>
                      <dd className="col-sm-7 mb-0">
                        {visit.respiratory_rate}
                      </dd>
                    </>
                  )}
                </dl>
              )}
            </div>
          </div>
        )}

        {visit &&
          (() => {
            const quillVal = (v) => (!v || v === "<p><br></p>" ? null : v);
            const soapFields = [
              { label: "Subjective", value: quillVal(visit.subjective) },
              { label: "Objective", value: quillVal(visit.objective) },
              { label: "Assessment", value: quillVal(visit.assessment) },
              { label: "Plan", value: quillVal(visit.plan) },
              {
                label: "Additional Notes",
                value: quillVal(visit.additional_notes),
              },
            ].filter((f) => f.value);

            return (
              <div className="card mb-3">
                <div className="card-header d-flex align-items-center py-2">
                  <span className="fw-semibold">
                    <i className="bi bi-file-text me-2" aria-hidden="true" />
                    SOAP Notes
                  </span>
                </div>
                <div className="card-body py-2 px-3">
                  {soapFields.length === 0 ? (
                    <p className="text-secondary small fst-italic mb-0">
                      No SOAP notes recorded yet.
                    </p>
                  ) : (
                    <div className="small">
                      {soapFields.map(({ label, value }, i) => (
                        <div
                          key={label}
                          className={i < soapFields.length - 1 ? "mb-2" : ""}
                        >
                          <div className="fw-semibold mb-1">{label}</div>
                          <div
                            className="ql-content"
                            dangerouslySetInnerHTML={{ __html: value }}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

        {visit && (
          <div className="card mb-3">
            <div className="card-header d-flex align-items-center py-2">
              <span className="fw-semibold">
                <i className="bi bi-search me-2" aria-hidden="true" />
                Diagnoses
                <span className="badge bg-secondary ms-2">
                  {diagnoses.length}
                </span>
              </span>
            </div>
            <div className="card-body py-2 px-3">
              {diagnoses.length === 0 ? (
                <p className="text-secondary small fst-italic mb-0">
                  No diagnoses recorded.
                </p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {diagnoses.map((dx) => (
                    <li key={dx._id} className="py-1 border-bottom">
                      <div className="small fw-semibold">
                        {dx.description}
                        {dx.code && (
                          <span className="text-secondary ms-1">
                            ({dx.code})
                          </span>
                        )}
                      </div>
                      <div className="small text-secondary">
                        {[dx.status, dx.nature].filter(Boolean).join(" · ")}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {visit && (
          <div className="card mb-3">
            <div className="card-header d-flex align-items-center py-2">
              <span className="fw-semibold">
                <i className="bi bi-capsule me-2" aria-hidden="true" />
                Prescriptions
                <span className="badge bg-secondary ms-2">
                  {prescriptions.length}
                </span>
              </span>
            </div>
            <div className="card-body py-2 px-3">
              {prescriptions.length === 0 ? (
                <p className="text-secondary small fst-italic mb-0">
                  No prescriptions recorded.
                </p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {prescriptions.map((rx) => (
                    <li key={rx._id} className="py-1 border-bottom">
                      <div className="small fw-semibold">
                        {rx.medication_name}
                      </div>
                      <div className="small text-secondary">
                        {[rx.status, rx.dosage, rx.frequency, rx.route]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {visit && (
          <div className="card mb-3">
            <div className="card-header d-flex align-items-center py-2">
              <span className="fw-semibold">
                <i className="bi bi-shield-plus me-2" aria-hidden="true" />
                Vaccinations
                <span className="badge bg-secondary ms-2">
                  {vaccinations.filter((v) => v.status !== "in error").length}
                </span>
              </span>
            </div>
            <div className="card-body py-2 px-3">
              {vaccinations.length === 0 ? (
                <p className="text-secondary small fst-italic mb-0">
                  No vaccinations recorded.
                </p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {vaccinations.map((v) => (
                    <li key={v._id} className="py-1 border-bottom">
                      <div
                        className={`small fw-semibold${v.status === "in error" ? " text-decoration-line-through opacity-50" : ""}`}
                      >
                        {v.vaccine_name}
                        {v.status === "in error" && (
                          <span className="badge bg-danger ms-1">In Error</span>
                        )}
                      </div>
                      <div className="small text-secondary">
                        Given {formatDate(v.administered_at)}
                        {v.due_date && ` · Due ${formatDate(v.due_date)}`}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {visit && (
          <div className="card mb-3">
            <div className="card-header d-flex align-items-center py-2">
              <span className="fw-semibold">
                <i className="bi bi-thermometer me-2" aria-hidden="true" />
                Lab Orders
                <span className="badge bg-secondary ms-2">
                  {labOrders.length}
                </span>
              </span>
            </div>
            <div className="card-body py-2 px-3">
              {labOrders.length === 0 ? (
                <p className="text-secondary small fst-italic mb-0">
                  No lab orders recorded.
                </p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {labOrders.map((lab) => (
                    <li key={lab._id} className="py-1 border-bottom">
                      <div className="small fw-semibold">{lab.test_name}</div>
                      <div className="small text-secondary">
                        {[
                          lab.status,
                          lab.result_value
                            ? `${lab.result_value}${lab.unit ? ` ${lab.unit}` : ""}`
                            : null,
                          lab.reference_range
                            ? `ref: ${lab.reference_range}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {visit && (
          <div className="card mb-3">
            <div className="card-header d-flex align-items-center py-2">
              <span className="fw-semibold">
                <i className="bi bi-receipt me-2" aria-hidden="true" />
                Services
                <span className="badge bg-secondary ms-2">
                  {services.filter((s) => s.status !== "in error").length}
                </span>
              </span>
            </div>
            <div className="card-body py-2 px-3">
              {services.length === 0 ? (
                <p className="text-secondary small fst-italic mb-0">
                  No services recorded.
                </p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {services.map((svc) => (
                    <li
                      key={svc._id}
                      className={`py-1 border-bottom${svc.status === "in error" ? " opacity-50 text-decoration-line-through" : ""}`}
                    >
                      <div className="small fw-semibold">
                        {svc.service_name}
                      </div>
                      <div className="small text-secondary">
                        {svc.quantity} × ${Number(svc.unit_price).toFixed(2)} =
                        ${Number(svc.total_amount).toFixed(2)}
                        {svc.status === "in error" && (
                          <span className="ms-2 badge bg-danger">In Error</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PatientDetailPanel;

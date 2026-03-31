import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import * as appointmentsApi from "../../api/appointments.js";
import * as visitsApi from "../../api/visits.js";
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
  visit,
  visitsLoading = false,
  onStatusChange,
  onEditAppointment,
}) => {
  const navigate = useNavigate();

  // ── action menu ──────────────────────────────────────────────────────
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
          visit.status === "completed" ? "View Visit Note" : "Open Visit Note",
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
        provider_id: appointment.provider_id,
        visit_date: new Date().toISOString(),
        status: "in-progress",
      };
      const visitRes = await visitsApi.create(visitPayload);
      const newVisit = visitRes.data;
      const apptRes = await appointmentsApi.updateStatus(
        appointment._id,
        "in-progress",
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
    <div className="card h-100" style={{ overflowY: "auto" }}>
      {/* ── patient header ─────────────────────────────────────── */}
      <div className="card-body border-bottom pb-3">
        <div className="d-flex align-items-start justify-content-between gap-2">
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

    </div>
  );
};

export default PatientDetailPanel;

import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as appointmentsApi from "../../../api/appointments.js";
import PatientCard from "../../../components/common/PatientCard.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import * as vaccinationsApi from "../../../api/vaccinations.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import DiagnosisModal from "../../../components/visits/DiagnosisModal.jsx";
import PrescriptionModal from "../../../components/visits/PrescriptionModal.jsx";
import LabResultModal from "../../../components/visits/LabResultModal.jsx";
import VaccinationModal from "../../../components/visits/VaccinationModal.jsx";
import AppointmentFormModal from "../../../components/appointments/AppointmentFormModal.jsx";

// ─── constants / helpers ──────────────────────────────────────────────────────

const PAGE_SIZE = 10;

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

const formatDate = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const VISIT_BADGE = { "in-progress": "warning", completed: "success" };

const PRESCRIPTION_BADGE = {
  active: "success",
  completed: "secondary",
  discontinued: "secondary",
  "in error": "danger",
};

const DIAGNOSIS_BADGE = {
  working: "warning",
  confirmed: "success",
  resolved: "secondary",
  "in error": "danger",
};

const LAB_BADGE = {
  pending: "warning",
  final: "success",
  corrected: "info",
  "in error": "danger",
};

const TIMELINE_ICON = {
  visit: "bi-clipboard2-pulse",
  vaccination: "bi-shield-plus",
  prescription: "bi-capsule",
  diagnosis: "bi-search",
  lab_result: "bi-flask",
};

const StatusBadge = ({ label, map }) => {
  const color = map[label] ?? "secondary";
  return <span className={`badge bg-${color}`}>{label}</span>;
};

// ─── tab panels ───────────────────────────────────────────────────────────────

const OverviewTab = ({ patient, primaryClient, additionalClients }) => (
  <div className="row g-3">
    {[
      ["Breed", patient.breed],
      ["Color", patient.color],
      ["Microchip", patient.microchip_number],
      [
        "Sex",
        [capitalize(patient.sex), patient.is_altered ? "(altered)" : ""]
          .filter(Boolean)
          .join(" ") || undefined,
      ],
      [
        "Date of Birth",
        patient.date_of_birth ? formatDate(patient.date_of_birth) : undefined,
      ],
      ["Approximate Age", patient.approximate_age],
    ].map(([label, value]) => (
      <div key={label} className="col-sm-6 col-md-4">
        <div className="fw-semibold small">{label}</div>
        <div>{value ?? "—"}</div>
      </div>
    ))}

    {/* ── clients ─────────────────────────────────── */}
    <div className="col-12">
      <div className="fw-semibold small mb-1">Clients</div>
      {!primaryClient && additionalClients.length === 0 ? (
        <span className="text-muted">No clients linked</span>
      ) : (
        <ul className="list-unstyled mb-0">
          {primaryClient && (
            <li className="mb-1">
              <Link
                to={`/admin/clients/${primaryClient._id}`}
                className="btn-link"
              >
                {primaryClient.name}
              </Link>
              <span
                className="badge bg-secondary ms-2"
                style={{ fontSize: "0.7em" }}
              >
                Guarantor
              </span>
            </li>
          )}
          {additionalClients.map((c) => (
            <li key={c._id} className="mb-1">
              <Link to={`/admin/clients/${c._id}`} className="btn-link">
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>

    {patient.notes && (
      <div className="col-12">
        <div className="fw-semibold small">Notes</div>
        <div className="text-preserve">{patient.notes}</div>
      </div>
    )}
  </div>
);

const VisitsTab = ({ visits }) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(visits.length / PAGE_SIZE);
  const paginated = visits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return visits.length === 0 ? (
    <p className="text-center py-3">No visit records found.</p>
  ) : (
    <>
      <div className="table-responsive">
        <table className="table table-hover mb-0" aria-label="Visits">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Chief Complaint</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((v) => (
              <tr key={v._id}>
                <td>{formatDate(v.visit_date)}</td>
                <td>{v.chief_complaint ?? "—"}</td>
                <td>
                  <StatusBadge label={v.status} map={VISIT_BADGE} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={visits.length}
          perPage={PAGE_SIZE}
        />
      </div>
    </>
  );
};

const VaccinationsTab = ({
  vaccinations,
  onAdd,
  onEdit,
  onToggleHide,
  actioning,
}) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(vaccinations.length / PAGE_SIZE);
  const paginated = vaccinations.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );
  return (
    <>
      <div className="d-flex justify-content-end mb-3">
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={onAdd}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Vaccination
        </button>
      </div>
      {vaccinations.length === 0 ? (
        <p className="text-center py-3">No vaccination records found.</p>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table table-hover mb-0" aria-label="Vaccinations">
              <thead>
                <tr>
                  <th scope="col">Vaccine</th>
                  <th scope="col">Administered</th>
                  <th scope="col">Due Date</th>
                  <th scope="col" />
                </tr>
              </thead>
              <tbody>
                {paginated.map((v) => (
                  <tr key={v._id}>
                    <td>
                      <button
                        type="button"
                        className="btn btn-link p-0 text-start"
                        onClick={() => onEdit(v)}
                      >
                        <span className="btn-link">{v.vaccine_name}</span>
                      </button>
                    </td>
                    <td>{formatDate(v.administered_at)}</td>
                    <td>
                      {v.due_date ? formatDate(v.due_date) : "—"}
                      {v.due_date && v.hidden_from_overdue && (
                        <span
                          className="badge bg-secondary ms-2"
                          title="Hidden from Overdue list"
                        >
                          Hidden
                        </span>
                      )}
                    </td>
                    <td className="text-end" style={{ width: "48px" }}>
                      <ActionMenu
                        ariaLabel="Actions"
                        disabled={actioning}
                        items={[
                          { label: "Edit", onClick: () => onEdit(v) },
                          ...(v.due_date
                            ? [
                                {
                                  label: v.hidden_from_overdue
                                    ? "Show in Overdue"
                                    : "Hide from Overdue",
                                  onClick: () =>
                                    onToggleHide(v._id, !v.hidden_from_overdue),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={vaccinations.length}
              perPage={PAGE_SIZE}
            />
          </div>
        </>
      )}
    </>
  );
};

const PrescriptionsTab = ({ prescriptions, onAdd, onEdit }) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(prescriptions.length / PAGE_SIZE);
  const paginated = prescriptions.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );
  return (
    <>
      <div className="d-flex justify-content-end mb-3">
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={onAdd}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Prescription
        </button>
      </div>
      {prescriptions.length === 0 ? (
        <p className="text-center py-3">No prescriptions found.</p>
      ) : (
        <>
          <div className="table-responsive">
            <table
              className="table table-hover mb-0"
              aria-label="Prescriptions"
            >
              <thead>
                <tr>
                  <th scope="col">Medication</th>
                  <th scope="col">Dosage</th>
                  <th scope="col">Start Date</th>
                  <th scope="col">Status</th>
                  <th scope="col" />
                </tr>
              </thead>
              <tbody>
                {paginated.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <button
                        type="button"
                        className="btn btn-link p-0 text-start"
                        onClick={() => onEdit(p)}
                      >
                        <span className="btn-link">{p.medication_name}</span>
                      </button>
                    </td>
                    <td>{p.dosage}</td>
                    <td>{formatDate(p.start_date)}</td>
                    <td>
                      <StatusBadge label={p.status} map={PRESCRIPTION_BADGE} />
                    </td>
                    <td className="text-end" style={{ width: "48px" }}>
                      <ActionMenu
                        ariaLabel="Actions"
                        items={[{ label: "Edit", onClick: () => onEdit(p) }]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={prescriptions.length}
              perPage={PAGE_SIZE}
            />
          </div>
        </>
      )}
    </>
  );
};

const DiagnosesTab = ({ diagnoses, onAdd, onEdit }) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(diagnoses.length / PAGE_SIZE);
  const paginated = diagnoses.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return (
    <>
      <div className="d-flex justify-content-end mb-3">
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={onAdd}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Diagnosis
        </button>
      </div>
      {diagnoses.length === 0 ? (
        <p className="text-center py-3">No diagnoses found.</p>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table table-hover mb-0" aria-label="Diagnoses">
              <thead>
                <tr>
                  <th scope="col">Description</th>
                  <th scope="col">Date</th>
                  <th scope="col">Status</th>
                  <th scope="col" />
                </tr>
              </thead>
              <tbody>
                {paginated.map((d) => (
                  <tr key={d._id}>
                    <td>
                      <button
                        type="button"
                        className="btn btn-link p-0 text-start"
                        onClick={() => onEdit(d)}
                      >
                        <span className="btn-link">{d.description}</span>
                      </button>
                    </td>
                    <td>{formatDate(d.diagnosed_at)}</td>
                    <td>
                      <StatusBadge label={d.status} map={DIAGNOSIS_BADGE} />
                    </td>
                    <td className="text-end" style={{ width: "48px" }}>
                      <ActionMenu
                        ariaLabel="Actions"
                        items={[{ label: "Edit", onClick: () => onEdit(d) }]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={diagnoses.length}
              perPage={PAGE_SIZE}
            />
          </div>
        </>
      )}
    </>
  );
};

const LabResultsTab = ({ labResults, onAdd, onEdit }) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(labResults.length / PAGE_SIZE);
  const paginated = labResults.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return (
    <>
      <div className="d-flex justify-content-end mb-3">
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={onAdd}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Lab Result
        </button>
      </div>
      {labResults.length === 0 ? (
        <p className="text-center py-3">No lab results found.</p>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table table-hover mb-0" aria-label="Lab Results">
              <thead>
                <tr>
                  <th scope="col">Test</th>
                  <th scope="col">Result</th>
                  <th scope="col">Date</th>
                  <th scope="col">Status</th>
                  <th scope="col" />
                </tr>
              </thead>
              <tbody>
                {paginated.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <button
                        type="button"
                        className="btn btn-link p-0 text-start"
                        onClick={() => onEdit(r)}
                      >
                        <span className="btn-link">{r.test_name}</span>
                      </button>
                    </td>
                    <td>
                      {r.result_value
                        ? `${r.result_value}${r.units ? ` ${r.units}` : ""}`
                        : "—"}
                    </td>
                    <td>{formatDate(r.collected_at ?? r.createdAt)}</td>
                    <td>
                      <StatusBadge label={r.status} map={LAB_BADGE} />
                    </td>
                    <td className="text-end" style={{ width: "48px" }}>
                      <ActionMenu
                        ariaLabel="Actions"
                        items={[{ label: "Edit", onClick: () => onEdit(r) }]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={labResults.length}
              perPage={PAGE_SIZE}
            />
          </div>
        </>
      )}
    </>
  );
};

const TimelineTab = ({ timeline }) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(timeline.length / PAGE_SIZE);
  const paginated = timeline.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return timeline.length === 0 ? (
    <p className="text-center py-3">No clinical records found.</p>
  ) : (
    <>
      <ol className="list-unstyled">
        {paginated.map((entry, idx) => {
          const icon = TIMELINE_ICON[entry.type] ?? "bi-circle";
          return (
            <li
              key={idx}
              className="d-flex gap-3 mb-3 pb-3"
              style={{
                borderBottom:
                  idx < paginated.length - 1
                    ? "1px solid rgba(98,89,202,0.12)"
                    : "none",
              }}
            >
              <div
                className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: 36,
                  height: 36,
                  background: "rgba(98,89,202,0.1)",
                }}
                aria-hidden="true"
              >
                <i className={`bi ${icon} fs-6`} />
              </div>
              <div>
                <div className="fw-semibold text-capitalize">
                  {entry.type.replace("_", " ")}
                </div>
                <small>{formatDate(entry.date)}</small>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-3">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={timeline.length}
          perPage={PAGE_SIZE}
        />
      </div>
    </>
  );
};

const APPOINTMENT_STATUS_BADGE = {
  scheduled: "primary",
  confirmed: "info",
  "in-progress": "warning",
  completed: "success",
  cancelled: "secondary",
  "no-show": "danger",
};

const AppointmentsTab = ({ appointments, onAdd, onEdit }) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(appointments.length / PAGE_SIZE);
  const paginated = appointments.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );
  return (
    <>
      <div className="d-flex justify-content-end mb-3">
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={onAdd}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Appointment
        </button>
      </div>
      {appointments.length === 0 ? (
        <p className="text-center py-3">No appointments found.</p>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table table-hover mb-0" aria-label="Appointments">
              <thead>
                <tr>
                  <th scope="col">Date &amp; Time</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Status</th>
                  <th scope="col" />
                </tr>
              </thead>
              <tbody>
                {paginated.map((appt) => (
                  <tr key={appt._id}>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button
                        type="button"
                        className="btn btn-link p-0 text-start"
                        onClick={() => onEdit(appt)}
                      >
                        {appt.scheduled_at
                          ? new Date(appt.scheduled_at).toLocaleString(
                              undefined,
                              {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                                hour: "numeric",
                                minute: "2-digit",
                              },
                            )
                          : "—"}
                      </button>
                    </td>
                    <td>{appt.reason ?? appt.reason_for_visit ?? "—"}</td>
                    <td>
                      <StatusBadge
                        label={appt.status}
                        map={APPOINTMENT_STATUS_BADGE}
                      />
                    </td>
                    <td className="text-end" style={{ width: "48px" }}>
                      <ActionMenu
                        ariaLabel="Appointment actions"
                        items={[{ label: "Edit", onClick: () => onEdit(appt) }]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={appointments.length}
              perPage={PAGE_SIZE}
            />
          </div>
        </>
      )}
    </>
  );
};

// ─── main page ────────────────────────────────────────────────────────────────

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "appointments", label: "Appointments" },
  { key: "visits", label: "Visits" },
  { key: "diagnoses", label: "Diagnoses" },
  { key: "prescriptions", label: "Prescriptions" },
  { key: "lab-results", label: "Lab Results" },
  { key: "vaccinations", label: "Vaccinations" },
  { key: "timeline", label: "Timeline" },
];

const PatientDetailPage = () => {
  const { id } = useParams();

  const [patient, setPatient] = useState(null);
  const [primaryClient, setPrimaryClient] = useState(null);
  const [additionalClients, setAdditionalClients] = useState([]);
  const [locationName, setLocationName] = useState(null);
  const [timelineData, setTimelineData] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [actioning, setActioning] = useState(false);
  const [confirm, setConfirm] = useState(null); // { title, message, onConfirm, variant?, confirmLabel? }
  const [deceasedDate, setDeceasedDate] = useState("");
  const [diagnosisModal, setDiagnosisModal] = useState(null); // null | { item: doc | null }
  const [prescriptionModal, setPrescriptionModal] = useState(null); // null | { item: doc | null }
  const [labResultModal, setLabResultModal] = useState(null); // null | { item: doc | null }
  const [vaccinationModal, setVaccinationModal] = useState(null); // null | { item: doc | null }
  const [apptModal, setApptModal] = useState({ open: false, id: null }); // appointment form modal

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [patientRes, timelineRes, appointmentsRes] = await Promise.all([
          patientsApi.getById(id),
          patientsApi.getTimeline(id),
          appointmentsApi.getByPatient(id),
        ]);
        if (cancelled) return;

        const p = patientRes.data;
        setPatient(p);
        setTimelineData(timelineRes.data);
        setAppointments(appointmentsRes.data ?? []);

        // Fetch primary client, additional clients, and location in parallel
        const additionalIds = Array.isArray(p.additional_client_ids)
          ? p.additional_client_ids
          : [];
        const [primaryRes, locationRes, ...additionalRes] = await Promise.all([
          p.primary_client_id
            ? clientsApi.getById(p.primary_client_id)
            : Promise.resolve(null),
          p.location_id
            ? locationsApi.getById(p.location_id)
            : Promise.resolve(null),
          ...additionalIds.map((cid) => clientsApi.getById(cid)),
        ]);
        if (cancelled) return;

        if (primaryRes) {
          const d = primaryRes.data;
          setPrimaryClient({
            _id: d._id,
            name: `${d.first_name} ${d.last_name}`,
          });
        }
        setAdditionalClients(
          additionalRes.filter(Boolean).map((r) => ({
            _id: r.data._id,
            name: `${r.data.first_name} ${r.data.last_name}`,
          })),
        );
        if (locationRes) {
          setLocationName(locationRes.data.name);
        }
      } catch {
        if (!cancelled) setError("Failed to load patient.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // ── actions ───────────────────────────────────────────────────────────────

  const handleToggleActive = () => {
    const activating = patient.is_active === false;
    setConfirm({
      title: activating ? "Mark as Active" : "Mark as Inactive",
      message: activating
        ? "Mark this patient as active?"
        : "Mark this patient as inactive?",
      confirmLabel: activating ? "Mark as Active" : "Mark as Inactive",
      variant: activating ? "success" : "warning",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          const res = await patientsApi.update(id, { is_active: activating });
          setPatient(res.data);
          toast.success(
            activating
              ? "Patient marked as active."
              : "Patient marked as inactive.",
          );
        } catch (err) {
          toast.error(
            err?.response?.data?.message ??
              (activating
                ? "Failed to mark patient as active."
                : "Failed to mark patient as inactive."),
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  const handleMarkDeceased = () => {
    const undoing = patient.is_deceased;
    if (!undoing) {
      // Default to today
      setDeceasedDate(new Date().toISOString().slice(0, 10));
    }
    setConfirm({
      title: undoing ? "Mark as Alive" : "Mark as Deceased",
      message: undoing
        ? "Remove the deceased status from this patient?"
        : "Mark this patient as deceased?",
      confirmLabel: undoing ? "Mark as Alive" : "Mark as Deceased",
      variant: undoing ? "success" : "danger",
      showDateField: !undoing,
      onConfirm: async (dateValue) => {
        setConfirm(null);
        setActioning(true);
        try {
          const body = { is_deceased: !undoing };
          if (!undoing && dateValue) body.deceased_date = dateValue;
          const res = await patientsApi.markDeceased(id, body);
          setPatient(res.data);
          toast.success(
            undoing
              ? "Patient marked as alive."
              : "Patient marked as deceased.",
          );
        } catch (err) {
          toast.error(
            err?.response?.data?.message ??
              (undoing
                ? "Failed to unmark patient as deceased."
                : "Failed to mark patient as deceased."),
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };
  const makeTimelineSaved = (key, setModal) => (doc) => {
    setTimelineData((prev) => {
      const existing = prev?.[key] ?? [];
      const idx = existing.findIndex((x) => x._id === doc._id);
      const updated =
        idx === -1
          ? [doc, ...existing]
          : existing.map((x) => (x._id === doc._id ? doc : x));
      return { ...prev, [key]: updated };
    });
    setModal(null);
  };

  const handleDiagnosisSaved = makeTimelineSaved(
    "diagnoses",
    setDiagnosisModal,
  );
  const handlePrescriptionSaved = makeTimelineSaved(
    "prescriptions",
    setPrescriptionModal,
  );
  const handleLabResultSaved = makeTimelineSaved(
    "lab_results",
    setLabResultModal,
  );
  const handleVaccinationSaved = makeTimelineSaved(
    "vaccinations",
    setVaccinationModal,
  );

  const handleToggleHideVaccination = async (vaccinationId, newValue) => {
    setActioning(true);
    try {
      await vaccinationsApi.update(vaccinationId, {
        hidden_from_overdue: newValue,
      });
      setTimelineData((prev) => ({
        ...prev,
        vaccinations: (prev?.vaccinations ?? []).map((v) =>
          v._id === vaccinationId ? { ...v, hidden_from_overdue: newValue } : v,
        ),
      }));
      toast.success(
        newValue ? "Hidden from Overdue list." : "Restored to Overdue list.",
      );
    } catch (err) {
      toast.error(
        err?.response?.data?.message ?? "Failed to update vaccination.",
      );
    } finally {
      setActioning(false);
    }
  };
  // ── render states ──────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="alert alert-danger" role="alert">
        <i
          className="bi bi-exclamation-triangle-fill me-2"
          aria-hidden="true"
        />
        {error ?? "Patient not found."}
      </div>
    );
  }

  const td = timelineData ?? {};
  const visits = td.visits ?? [];
  const vaccinations = td.vaccinations ?? [];
  const prescriptions = td.prescriptions ?? [];
  const diagnoses = td.diagnoses ?? [];
  const labResults = td.lab_results ?? [];
  const timeline = td.timeline ?? [];

  // ── tab counts ────────────────────────────────────────────────────────────
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const tabCounts = {
    appointments: appointments.filter(
      (a) => a.scheduled_at && new Date(a.scheduled_at) >= todayStart,
    ).length,
    visits: visits.length,
    diagnoses: diagnoses.filter(
      (d) => d.status === "working" || d.status === "confirmed",
    ).length,
    prescriptions: prescriptions.filter((p) => p.status === "active").length,
    "lab-results": labResults.filter((r) => r.status === "final").length,
    vaccinations: vaccinations.filter((v) => {
      if (!v.due_date) return false;
      const due = new Date(v.due_date);
      if (due < todayStart) return !v.hidden_from_overdue;
      return true;
    }).length,
  };

  return (
    <div>
      {/* ── breadcrumb ────────────────────────────────────────── */}
      <nav aria-label="breadcrumb" className="mb-3">
        <ol className="breadcrumb mb-0">
          <li className="breadcrumb-item">
            <Link to="/admin/patients" className="btn-link">
              Patients
            </Link>
          </li>
          <li className="breadcrumb-item active" aria-current="page">
            {patient?.name ?? "Patient"}
          </li>
        </ol>
      </nav>

      {/* ── patient header card ───────────────────────────────── */}
      <PatientCard
        patient={patient}
        primaryClient={primaryClient}
        additionalCount={additionalClients.length}
        locationName={locationName}
        onMarkDeceased={handleMarkDeceased}
        onToggleActive={handleToggleActive}
        actioning={actioning}
      />

      {/* ── clinical tabs ─────────────────────────────────────── */}
      <div className="card">
        <div className="card-header p-0">
          <ul className="nav nav-underline nav-fill px-3" role="tablist">
            {TABS.map(({ key, label }) => (
              <li key={key} className="nav-item" role="presentation">
                <button
                  className={`nav-link${activeTab === key ? " active" : ""}`}
                  role="tab"
                  aria-selected={activeTab === key}
                  onClick={() => setActiveTab(key)}
                >
                  {label}
                  {tabCounts[key] > 0 && (
                    <span className="badge bg-secondary ms-2">
                      {tabCounts[key]}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="card-body">
          {activeTab === "overview" && (
            <OverviewTab
              patient={patient}
              primaryClient={primaryClient}
              additionalClients={additionalClients}
            />
          )}
          {activeTab === "visits" && <VisitsTab visits={visits} />}
          {activeTab === "vaccinations" && (
            <VaccinationsTab
              vaccinations={vaccinations}
              onAdd={() => setVaccinationModal({ item: null })}
              onEdit={(v) => setVaccinationModal({ item: v })}
              onToggleHide={handleToggleHideVaccination}
              actioning={actioning}
            />
          )}
          {activeTab === "prescriptions" && (
            <PrescriptionsTab
              prescriptions={prescriptions}
              onAdd={() => setPrescriptionModal({ item: null })}
              onEdit={(p) => setPrescriptionModal({ item: p })}
            />
          )}
          {activeTab === "diagnoses" && (
            <DiagnosesTab
              diagnoses={diagnoses}
              onAdd={() => setDiagnosisModal({ item: null })}
              onEdit={(d) => setDiagnosisModal({ item: d })}
            />
          )}
          {activeTab === "lab-results" && (
            <LabResultsTab
              labResults={labResults}
              onAdd={() => setLabResultModal({ item: null })}
              onEdit={(r) => setLabResultModal({ item: r })}
            />
          )}
          {activeTab === "appointments" && (
            <AppointmentsTab
              appointments={appointments}
              onAdd={() => setApptModal({ open: true, id: null })}
              onEdit={(appt) => setApptModal({ open: true, id: appt._id })}
            />
          )}
          {activeTab === "timeline" && <TimelineTab timeline={timeline} />}
        </div>
      </div>

      {/* ── diagnosis modal ──────────────────────────────────── */}
      <DiagnosisModal
        show={!!diagnosisModal}
        onClose={() => setDiagnosisModal(null)}
        onSaved={handleDiagnosisSaved}
        visitId={undefined}
        patientId={id}
        item={diagnosisModal?.item ?? null}
      />

      {/* ── prescription modal ───────────────────────────────── */}
      <PrescriptionModal
        show={!!prescriptionModal}
        onClose={() => setPrescriptionModal(null)}
        onSaved={handlePrescriptionSaved}
        visitId={undefined}
        patientId={id}
        item={prescriptionModal?.item ?? null}
      />

      {/* ── lab result modal ─────────────────────────────────── */}
      <LabResultModal
        show={!!labResultModal}
        onClose={() => setLabResultModal(null)}
        onSaved={handleLabResultSaved}
        visitId={undefined}
        patientId={id}
        item={labResultModal?.item ?? null}
      />

      {/* ── vaccination modal ────────────────────────────────── */}
      <VaccinationModal
        show={!!vaccinationModal}
        onClose={() => setVaccinationModal(null)}
        onSaved={handleVaccinationSaved}
        visitId={undefined}
        patientId={id}
        item={vaccinationModal?.item ?? null}
      />

      {/* ── appointment form modal ───────────────────────────── */}
      <AppointmentFormModal
        show={apptModal.open}
        onClose={() => setApptModal({ open: false, id: null })}
        appointmentId={apptModal.id}
        defaultPatientId={id}
        onSaved={(saved) => {
          setAppointments((prev) => {
            const idx = prev.findIndex((a) => a._id === saved._id);
            return idx >= 0
              ? prev.map((a) => (a._id === saved._id ? saved : a))
              : [...prev, saved];
          });
          setApptModal({ open: false, id: null });
        }}
        onDeleted={(deletedId) => {
          setAppointments((prev) => prev.filter((a) => a._id !== deletedId));
          setApptModal({ open: false, id: null });
        }}
      />

      {/* ── confirmation modal ────────────────────────────────── */}
      {confirm && (
        <ConfirmModal
          show={!!confirm}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant ?? "danger"}
          onConfirm={() => confirm.onConfirm(deceasedDate)}
          onCancel={() => setConfirm(null)}
        >
          {confirm.showDateField && (
            <div>
              <label htmlFor="deceased-date" className="form-label fw-semibold">
                Date of Death
              </label>
              <input
                id="deceased-date"
                type="date"
                className="form-control"
                value={deceasedDate}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDeceasedDate(e.target.value)}
              />
            </div>
          )}
        </ConfirmModal>
      )}
    </div>
  );
};

export default PatientDetailPage;

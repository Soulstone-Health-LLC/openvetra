import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as appointmentsApi from "../../../api/appointments.js";
import * as chargesApi from "../../../api/charges.js";
import * as serviceItemsApi from "../../../api/serviceItems.js";
import * as prescriptionsApi from "../../../api/prescriptions.js";
import * as labOrdersApi from "../../../api/labOrders.js";
import * as vaccinationsApi from "../../../api/vaccinations.js";
import * as allocationsApi from "../../../api/allocations.js";
import PatientCard from "../../../components/common/PatientCard.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import CorrectChargeModal from "../../../components/common/CorrectChargeModal.jsx";
import AllocateModal from "../../../components/common/AllocateModal.jsx";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import DiagnosisModal from "../../../components/visits/DiagnosisModal.jsx";
import PrescriptionModal from "../../../components/visits/PrescriptionModal.jsx";
import LabOrderModal from "../../../components/visits/LabOrderModal.jsx";
import VaccinationModal from "../../../components/visits/VaccinationModal.jsx";
import ServiceModal from "../../../components/visits/ServiceModal.jsx";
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

const StatusBadge = ({ label, map }) => {
  const color = map[label] ?? "secondary";
  return <span className={`badge bg-${color}`}>{label}</span>;
};

const fmt$ = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n);

const CHARGE_SOURCE_LABELS = {
  service_item: "Service",
  vaccination: "Vaccination",
  prescription: "Prescription",
  lab_order: "Lab Order",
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
  const sorted = [...visits].sort(
    (a, b) => new Date(b.visit_date ?? 0) - new Date(a.visit_date ?? 0),
  );
  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paginated = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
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
                <td>
                  <Link
                    to={`/admin/visits/${v._id}`}
                    className="btn-link fw-semibold"
                  >
                    {formatDate(v.visit_date)}
                  </Link>
                </td>
                <td>{v.chief_complaint ?? "—"}</td>
                <td>{capitalize(v.status ?? "")}</td>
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
          totalItems={sorted.length}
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
  const sorted = [...vaccinations].sort(
    (a, b) =>
      new Date(b.administered_at ?? 0) - new Date(a.administered_at ?? 0),
  );
  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paginated = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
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
                        <span
                          className={`btn-link${v.status === "in error" ? " text-decoration-line-through opacity-50" : ""}`}
                        >
                          {v.vaccine_name}
                        </span>
                      </button>
                      {v.status === "in error" && (
                        <span className="badge bg-danger ms-2">In Error</span>
                      )}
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
              totalItems={sorted.length}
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
  const sorted = [...prescriptions].sort(
    (a, b) => new Date(b.start_date ?? 0) - new Date(a.start_date ?? 0),
  );
  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paginated = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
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
                    <td>{capitalize(p.status ?? "")}</td>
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
              totalItems={sorted.length}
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
  const sorted = [...diagnoses].sort(
    (a, b) => new Date(b.diagnosed_at ?? 0) - new Date(a.diagnosed_at ?? 0),
  );
  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paginated = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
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
                    <td>{capitalize(d.status ?? "")}</td>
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
              totalItems={sorted.length}
              perPage={PAGE_SIZE}
            />
          </div>
        </>
      )}
    </>
  );
};

const LabOrdersTab = ({ labOrders, onAdd, onEdit }) => {
  const [page, setPage] = useState(1);
  const sorted = [...labOrders].sort(
    (a, b) =>
      new Date(b.collected_at ?? b.createdAt ?? 0) -
      new Date(a.collected_at ?? a.createdAt ?? 0),
  );
  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paginated = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return (
    <>
      <div className="d-flex justify-content-end mb-3">
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={onAdd}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Lab Order
        </button>
      </div>
      {labOrders.length === 0 ? (
        <p className="text-center py-3">No lab orders found.</p>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table table-hover mb-0" aria-label="Lab Orders">
              <thead>
                <tr>
                  <th scope="col">Test</th>
                  <th scope="col">Result</th>
                  <th scope="col">Date</th>
                  <th scope="col">Status</th>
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
                    <td>{capitalize(r.status ?? "")}</td>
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
              totalItems={sorted.length}
              perPage={PAGE_SIZE}
            />
          </div>
        </>
      )}
    </>
  );
};

const AppointmentsTab = ({ appointments, onAdd, onEdit }) => {
  const [page, setPage] = useState(1);
  const sorted = [...appointments].sort(
    (a, b) => new Date(b.scheduled_at ?? 0) - new Date(a.scheduled_at ?? 0),
  );
  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paginated = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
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
                    <td>{capitalize(appt.status ?? "")}</td>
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
              totalItems={sorted.length}
              perPage={PAGE_SIZE}
            />
          </div>
        </>
      )}
    </>
  );
};

// ─── main page ────────────────────────────────────────────────────────────────

const ChargesTab = ({
  posted,
  unposted,
  onEditUnposted,
  onPost,
  onUnpost,
  onCorrect,
  onAllocate,
  onPostAll,
  onAutoAllocate,
  actioning,
  postingAll,
  autoAllocating,
}) => {
  const [page, setPage] = useState(1);
  const combined = [
    ...posted.map((c) => ({
      _key: c._id,
      _status: "Posted",
      _type: CHARGE_SOURCE_LABELS[c.source_type] ?? c.source_type ?? "—",
      _description: c.description ?? "—",
      _visitId: c.visit_id,
      _date: c.posted_at,
      _amount: c.total_amount,
      _remaining: c.remaining_balance,
      _rawItem: null,
      _postedCharge: c,
    })),
    ...unposted.map((u) => ({
      _key: `${u._type}-${u._id}`,
      _status: "Unposted",
      _type: CHARGE_SOURCE_LABELS[u._type] ?? u._type ?? "—",
      _description: u.description ?? "—",
      _visitId: u.visit_id,
      _date: u.createdAt,
      _amount: u.total_amount ?? u.unit_price,
      _remaining: null,
      _rawItem: u,
      _postedCharge: null,
    })),
  ].sort((a, b) => new Date(b._date ?? 0) - new Date(a._date ?? 0));

  const totalPages = Math.ceil(combined.length / PAGE_SIZE);
  const paginated = combined.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return combined.length === 0 ? (
    <p className="text-center py-3">No charges found.</p>
  ) : (
    <>
      <div className="table-responsive">
        <table className="table table-hover mb-0" aria-label="Charges">
          <thead>
            <tr>
              <th scope="col">Status</th>
              <th scope="col">Type</th>
              <th scope="col">Description</th>
              <th scope="col">Visit</th>
              <th scope="col">Date</th>
              <th scope="col" className="text-end">
                Amount
              </th>
              <th scope="col" className="text-end">
                Remaining
              </th>
              <th scope="col" className="text-end">
                <ActionMenu
                  disabled={postingAll || autoAllocating}
                  ariaLabel="Charges actions"
                  items={[
                    {
                      label: `Post All${unposted.length > 0 ? ` (${unposted.length})` : ""}`,
                      onClick: () => onPostAll(unposted),
                    },
                    {
                      label: "Auto Allocate",
                      onClick: onAutoAllocate,
                    },
                  ]}
                />
              </th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((row) => (
              <tr key={row._key}>
                <td>{row._status}</td>
                <td>{row._type}</td>
                <td>
                  {row._status === "Unposted" && row._rawItem ? (
                    <button
                      type="button"
                      className="btn btn-link p-0 text-start"
                      onClick={() => onEditUnposted(row._rawItem)}
                    >
                      {row._description}
                    </button>
                  ) : (
                    row._description
                  )}
                </td>
                <td>
                  {row._visitId ? (
                    <Link
                      to={`/admin/visits/${row._visitId}`}
                      className="btn-link"
                    >
                      View Visit
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{formatDate(row._date)}</td>
                <td className="text-end">{fmt$(row._amount)}</td>
                <td className="text-end">
                  {row._status === "Posted" ? (
                    <span
                      className={
                        (row._remaining ?? 0) > 0
                          ? "text-danger fw-semibold"
                          : "text-success"
                      }
                    >
                      {fmt$(row._remaining)}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="text-end" style={{ width: "90px" }}>
                  {row._status === "Unposted" && row._rawItem ? (
                    <button
                      className="btn btn-sm btn-outline-primary"
                      disabled={actioning === row._rawItem._id}
                      onClick={() => onPost(row._rawItem)}
                    >
                      {actioning === row._rawItem._id ? (
                        <span
                          className="spinner-border spinner-border-sm"
                          role="status"
                          aria-hidden="true"
                        />
                      ) : (
                        "Post"
                      )}
                    </button>
                  ) : row._status === "Posted" && row._postedCharge ? (
                    <div className="d-flex gap-1 justify-content-end">
                      {row._postedCharge.total_amount -
                        row._postedCharge.remaining_balance <
                        0.01 && (
                        <>
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            title="Unpost charge"
                            disabled={actioning === row._postedCharge._id}
                            onClick={() => onUnpost(row._postedCharge)}
                          >
                            {actioning === row._postedCharge._id ? (
                              <span
                                className="spinner-border spinner-border-sm"
                                aria-hidden="true"
                              />
                            ) : (
                              <i
                                className="bi bi-arrow-counterclockwise"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                          <button
                            className="btn btn-sm btn-outline-primary"
                            title="Correct charge"
                            disabled={actioning === row._postedCharge._id}
                            onClick={() => onCorrect(row._postedCharge)}
                          >
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                        </>
                      )}
                      {row._postedCharge.remaining_balance > 0 && (
                        <button
                          className="btn btn-sm btn-outline-success"
                          title="Allocate payment"
                          disabled={actioning === row._postedCharge._id}
                          onClick={() => onAllocate(row._postedCharge)}
                        >
                          Allocate
                        </button>
                      )}
                    </div>
                  ) : null}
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
          totalItems={combined.length}
          perPage={PAGE_SIZE}
        />
      </div>
    </>
  );
};

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "appointments", label: "Appointments" },
  { key: "visits", label: "Visits" },
  { key: "diagnoses", label: "Diagnoses" },
  { key: "prescriptions", label: "Prescriptions" },
  { key: "lab-orders", label: "Lab Orders" },
  { key: "vaccinations", label: "Vaccinations" },
  { key: "charges", label: "Charges" },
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
  const [labOrderModal, setLabOrderModal] = useState(null); // null | { item: doc | null }
  const [vaccinationModal, setVaccinationModal] = useState(null); // null | { item: doc | null }
  const [apptModal, setApptModal] = useState({ open: false, id: null }); // appointment form modal
  const [patientCharges, setPatientCharges] = useState({
    posted: [],
    unposted: [],
  });
  const [chargesEditModal, setChargesEditModal] = useState({
    type: null,
    item: null,
  });
  const [chargingItem, setChargingItem] = useState(null);
  const [correctChargeItem, setCorrectChargeItem] = useState(null);
  const [allocateChargeItem, setAllocateChargeItem] = useState(null);
  const [postingAll, setPostingAll] = useState(false);
  const [autoAllocating, setAutoAllocating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [
          patientRes,
          timelineRes,
          appointmentsRes,
          postedChargesRes,
          unpostedChargesRes,
        ] = await Promise.all([
          patientsApi.getById(id),
          patientsApi.getTimeline(id),
          appointmentsApi.getByPatient(id),
          chargesApi.getChargesByPatient(id),
          chargesApi.getUnposted({ patient_id: id, limit: 9999 }),
        ]);
        if (cancelled) return;

        const p = patientRes.data;
        setPatient(p);
        setTimelineData(timelineRes.data);
        setAppointments(appointmentsRes.data ?? []);
        setPatientCharges({
          posted: postedChargesRes.data ?? [],
          unposted: unpostedChargesRes.data?.data ?? [],
        });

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
  const handleLabOrderSaved = makeTimelineSaved(
    "lab_orders",
    setLabOrderModal,
  );
  const handleVaccinationSaved = makeTimelineSaved(
    "vaccinations",
    setVaccinationModal,
  );

  const getPostFn = (type) => {
    switch (type) {
      case "service_item":
        return serviceItemsApi.post;
      case "vaccination":
        return vaccinationsApi.post;
      case "prescription":
        return prescriptionsApi.post;
      case "lab_order":
        return labOrdersApi.post;
      default:
        return null;
    }
  };

  const handlePostCharge = async (item) => {
    const postFn = getPostFn(item._type);
    if (!postFn) return;
    setChargingItem(item._id);
    try {
      await postFn(item._id);
      toast.success(
        `${CHARGE_SOURCE_LABELS[item._type] ?? item._type} posted to ledger.`,
      );
      reloadCharges();
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to post item.");
    } finally {
      setChargingItem(null);
    }
  };

  const getUnpostFn = (sourceType) => {
    switch (sourceType) {
      case "service_item":
        return serviceItemsApi.unpost;
      case "vaccination":
        return vaccinationsApi.unpost;
      case "prescription":
        return prescriptionsApi.unpost;
      case "lab_order":
        return labOrdersApi.unpost;
      default:
        return null;
    }
  };

  const handleUnpostCharge = async (charge) => {
    const fn = getUnpostFn(charge.source_type);
    if (!fn) return;
    setChargingItem(charge._id);
    try {
      await fn(charge.source_id);
      toast.success("Charge unposted successfully.");
      reloadCharges();
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to unpost charge.");
    } finally {
      setChargingItem(null);
    }
  };

  // Optimistic update for unposted item edits — mirrors makeTimelineSaved.
  // descKey is the source-document field that the aggregation uses for `description`
  // (e.g. "vaccine_name", "medication_name", "test_name", "service_name").
  const patchUnposted = (savedDoc, descKey) => {
    setPatientCharges((prev) => ({
      ...prev,
      unposted: prev.unposted.map((u) =>
        String(u._id) === String(savedDoc._id)
          ? {
              ...u,
              ...savedDoc,
              description:
                savedDoc[descKey] ?? savedDoc.description ?? u.description,
            }
          : u,
      ),
    }));
  };

  const reloadCharges = async () => {
    try {
      const [postedRes, unpostedRes] = await Promise.all([
        chargesApi.getChargesByPatient(id),
        chargesApi.getUnposted({ patient_id: id, limit: 9999 }),
      ]);
      setPatientCharges({
        posted: postedRes.data ?? [],
        unposted: unpostedRes.data?.data ?? [],
      });
    } catch {
      // non-fatal — charges tab will just be stale
    }
  };

  const handlePostAll = async (unpostedItems) => {
    setPostingAll(true);
    try {
      const results = await Promise.allSettled(
        unpostedItems.map((item) => {
          const fn = getPostFn(item._type);
          return fn ? fn(item._id) : Promise.reject(new Error("Unknown type"));
        }),
      );
      const succeeded = results.filter((r) => r.status === "fulfilled").length;
      const failCount = results.filter((r) => r.status === "rejected").length;
      if (succeeded > 0) {
        toast.success(
          `${succeeded} charge${succeeded !== 1 ? "s" : ""} posted to ledger.`,
        );
        reloadCharges();
      }
      if (failCount > 0) {
        toast.error(
          `${failCount} charge${failCount !== 1 ? "s" : ""} failed to post.`,
        );
      }
    } catch {
      toast.error("Failed to post charges.");
    } finally {
      setPostingAll(false);
    }
  };

  const handleAutoAllocate = async () => {
    setAutoAllocating(true);
    try {
      const res = await allocationsApi.autoAllocate({ patient_id: id });
      const { allocations_created, amount_applied } = res.data;
      if (allocations_created === 0) {
        toast.info(
          "No allocations to apply — all charges are fully paid or no payments are available.",
        );
      } else {
        toast.success(
          `Applied ${fmt$(amount_applied)} across ${allocations_created} allocation${
            allocations_created !== 1 ? "s" : ""
          }.`,
        );
        reloadCharges();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Auto-allocate failed.");
    } finally {
      setAutoAllocating(false);
    }
  };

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
  const labOrders = td.lab_orders ?? [];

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
    "lab-orders": labOrders.filter((r) => r.status === "final").length,
    vaccinations: vaccinations.filter((v) => {
      if (v.status === "in error") return false;
      if (!v.due_date) return false;
      const due = new Date(v.due_date);
      if (due < todayStart) return !v.hidden_from_overdue;
      return true;
    }).length,
    charges: patientCharges.posted.length + patientCharges.unposted.length,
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
                      {tabCounts[key] > 99 ? "99+" : tabCounts[key]}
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
          {activeTab === "lab-orders" && (
            <LabOrdersTab
              labOrders={labOrders}
              onAdd={() => setLabOrderModal({ item: null })}
              onEdit={(r) => setLabOrderModal({ item: r })}
            />
          )}
          {activeTab === "appointments" && (
            <AppointmentsTab
              appointments={appointments}
              onAdd={() => setApptModal({ open: true, id: null })}
              onEdit={(appt) => setApptModal({ open: true, id: appt._id })}
            />
          )}
          {activeTab === "charges" && (
            <ChargesTab
              posted={patientCharges.posted}
              unposted={patientCharges.unposted}
              onPost={handlePostCharge}
              actioning={chargingItem}
              onEditUnposted={(item) => {
                const TYPE_MAP = {
                  service_item: "service",
                  vaccination: "vacc",
                  prescription: "rx",
                  lab_order: "lab",
                };
                setChargesEditModal({
                  type: TYPE_MAP[item._type] ?? null,
                  item,
                });
              }}
              onUnpost={handleUnpostCharge}
              onCorrect={(c) => setCorrectChargeItem(c)}
              onAllocate={(c) => setAllocateChargeItem(c)}
              postingAll={postingAll}
              autoAllocating={autoAllocating}
              onPostAll={(unpostedItems) => {
                if (unpostedItems.length === 0) return;
                setConfirm({
                  title: "Post All Charges",
                  message: `Post all ${unpostedItems.length} unposted charge${unpostedItems.length !== 1 ? "s" : ""} to the ledger? This cannot be undone.`,
                  confirmLabel: "Post All",
                  variant: "primary",
                  onConfirm: () => {
                    setConfirm(null);
                    handlePostAll(unpostedItems);
                  },
                });
              }}
              onAutoAllocate={() => {
                setConfirm({
                  title: "Auto Allocate Payments",
                  message:
                    "Automatically apply available payments to all posted charges for this patient using first-in, first-out order. This cannot be undone.",
                  confirmLabel: "Auto Allocate",
                  variant: "success",
                  onConfirm: () => {
                    setConfirm(null);
                    handleAutoAllocate();
                  },
                });
              }}
            />
          )}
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

      {/* ── lab order modal ─────────────────────────────────── */}
      <LabOrderModal
        show={!!labOrderModal}
        onClose={() => setLabOrderModal(null)}
        onSaved={handleLabOrderSaved}
        visitId={undefined}
        patientId={id}
        item={labOrderModal?.item ?? null}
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

      {/* ── charges edit modals ──────────────────────────────── */}
      <ServiceModal
        show={chargesEditModal.type === "service"}
        onClose={() => setChargesEditModal({ type: null, item: null })}
        onSaved={(doc) => {
          setChargesEditModal({ type: null, item: null });
          patchUnposted(doc, "service_name");
          reloadCharges();
        }}
        visitId={chargesEditModal.item?.visit_id}
        patientId={id}
        clientId={chargesEditModal.item?.client_id}
        locationId={chargesEditModal.item?.location_id}
        item={
          chargesEditModal.type === "service" ? chargesEditModal.item : null
        }
      />
      <VaccinationModal
        show={chargesEditModal.type === "vacc"}
        onClose={() => setChargesEditModal({ type: null, item: null })}
        onSaved={(doc) => {
          setChargesEditModal({ type: null, item: null });
          patchUnposted(doc, "vaccine_name");
          reloadCharges();
        }}
        visitId={chargesEditModal.item?.visit_id}
        patientId={id}
        locationId={chargesEditModal.item?.location_id}
        item={chargesEditModal.type === "vacc" ? chargesEditModal.item : null}
      />
      <PrescriptionModal
        show={chargesEditModal.type === "rx"}
        onClose={() => setChargesEditModal({ type: null, item: null })}
        onSaved={(doc) => {
          setChargesEditModal({ type: null, item: null });
          patchUnposted(doc, "medication_name");
          reloadCharges();
        }}
        visitId={chargesEditModal.item?.visit_id}
        patientId={id}
        locationId={chargesEditModal.item?.location_id}
        item={chargesEditModal.type === "rx" ? chargesEditModal.item : null}
      />
      <LabOrderModal
        show={chargesEditModal.type === "lab"}
        onClose={() => setChargesEditModal({ type: null, item: null })}
        onSaved={(doc) => {
          setChargesEditModal({ type: null, item: null });
          patchUnposted(doc, "test_name");
          reloadCharges();
        }}
        visitId={chargesEditModal.item?.visit_id}
        patientId={id}
        locationId={chargesEditModal.item?.location_id}
        item={chargesEditModal.type === "lab" ? chargesEditModal.item : null}
      />

      {/* ── charges correct / allocate modals ─────────────────── */}
      <CorrectChargeModal
        show={correctChargeItem != null}
        charge={correctChargeItem}
        onClose={() => setCorrectChargeItem(null)}
        onSaved={(updated) => {
          setCorrectChargeItem(null);
          setPatientCharges((prev) => ({
            ...prev,
            posted: prev.posted.map((c) =>
              c._id === updated._id ? updated : c,
            ),
          }));
        }}
      />
      <AllocateModal
        show={allocateChargeItem != null}
        charge={allocateChargeItem}
        onClose={() => setAllocateChargeItem(null)}
        onSuccess={() => {
          setAllocateChargeItem(null);
          reloadCharges();
        }}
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

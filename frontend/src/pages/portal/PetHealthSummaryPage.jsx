import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import * as portalApi from "../../api/portal.js";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import { usePagination } from "../../hooks/usePagination.js";

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" }) : "—";

const fmt$ = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

// ── Tab data loaders ──────────────────────────────────────────────────────────

const today = new Date();

const TRUNCATE = 150;
const AssessmentCell = ({ text }) => {
  const [expanded, setExpanded] = useState(false);
  if (!text) return <span className="text-muted">—</span>;
  if (text.length <= TRUNCATE) return <span>{text}</span>;
  return (
    <span>
      {expanded ? text : `${text.slice(0, TRUNCATE)}…`}{" "}
      <button
        type="button"
        className="btn btn-link btn-sm p-0 align-baseline"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        {expanded ? "Show less" : "Show more"}
      </button>
    </span>
  );
};

// ── Tab panels ────────────────────────────────────────────────────────────────

const AppointmentsTab = ({ petId }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    portalApi
      .getAppointments(petId)
      .then((res) => {
        if (!cancelled) setData(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load appointments.");
      });
    return () => {
      cancelled = true;
    };
  }, [petId]);

  const { page, setPage, pageData, totalPages, totalItems } =
    usePagination(data);

  if (error) return <ErrorAlert error={error} />;
  if (!data) return <LoadingSpinner message="Loading appointments…" />;
  if (data.length === 0)
    return <p className="text-muted py-2">No appointments on record.</p>;
  return (
    <>
      <div className="table-responsive">
        <table
          className="table table-hover align-middle mb-0"
          aria-label="Appointments"
        >
          <thead className="table-light">
            <tr>
              <th scope="col">Date &amp; Time</th>
              <th scope="col">Type</th>
              <th scope="col">Status</th>
              <th scope="col">Location</th>
              <th scope="col">Provider</th>
            </tr>
          </thead>
          <tbody>
            {pageData.map((appt) => {
              const loc = appt.location_id;
              return (
                <tr key={appt._id}>
                  <td>
                    {new Date(appt.scheduled_at).toLocaleString("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </td>
                  <td>{capitalize(appt.appointment_type ?? "")}</td>
                  <td>{capitalize(appt.status ?? "")}</td>
                  <td>
                    {loc ? (
                      `${loc.name}${loc.city ? `, ${loc.city}` : ""}`
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    {appt.provider_name ?? (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="p-3">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={totalItems}
          perPage={10}
        />
      </div>
    </>
  );
};

const VaccinationsTab = ({ petId }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    portalApi
      .getVaccinations(petId)
      .then((res) => {
        if (!cancelled) setData(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load vaccinations.");
      });
    return () => {
      cancelled = true;
    };
  }, [petId]);

  const { page, setPage, pageData, totalPages, totalItems } =
    usePagination(data);

  if (error) return <ErrorAlert error={error} />;
  if (!data) return <LoadingSpinner message="Loading vaccinations…" />;
  if (data.length === 0)
    return <p className="text-muted py-2">No vaccination records.</p>;
  return (
    <>
      <div className="table-responsive">
        <table
          className="table table-hover align-middle mb-0"
          aria-label="Vaccinations"
        >
          <thead className="table-light">
            <tr>
              <th scope="col">Vaccine</th>
              <th scope="col">Administered</th>
              <th scope="col">Due Date</th>
              <th scope="col">Lot #</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {pageData.map((vax) => {
              const overdue = vax.due_date && new Date(vax.due_date) < today;
              return (
                <tr key={vax._id} className={overdue ? "table-warning" : ""}>
                  <td>{vax.vaccine_name}</td>
                  <td>{formatDate(vax.administered_at)}</td>
                  <td>
                    {vax.due_date ? (
                      <span>
                        {formatDate(vax.due_date)}
                        {overdue && (
                          <span className="text-danger ms-2 small">
                            (Overdue)
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    {vax.lot_number ?? <span className="text-muted">—</span>}
                  </td>
                  <td>{vax.status === "in error" ? "In Error" : "Recorded"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="p-3">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={totalItems}
          perPage={10}
        />
      </div>
    </>
  );
};

const VisitsTab = ({ petId }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    portalApi
      .getVisits(petId)
      .then((res) => {
        if (!cancelled) setData(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load visit summaries.");
      });
    return () => {
      cancelled = true;
    };
  }, [petId]);

  const { page, setPage, pageData, totalPages, totalItems } =
    usePagination(data);

  const handleDownloadPDF = async (visitId) => {
    setDownloadingId(visitId);
    try {
      const res = await portalApi.getVisitSummaryPDF(petId, visitId);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `visit-summary-${visitId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      // silently ignore — server error will surface in the network tab
    } finally {
      setDownloadingId(null);
    }
  };

  if (error) return <ErrorAlert error={error} />;
  if (!data) return <LoadingSpinner message="Loading visits…" />;
  if (data.length === 0)
    return <p className="text-muted py-2">No completed visits on record.</p>;
  return (
    <>
      <div className="table-responsive">
        <table
          className="table table-hover align-middle mb-0"
          aria-label="Visits"
        >
          <thead className="table-light">
            <tr>
              <th scope="col">Visit Date</th>
              <th scope="col">Chief Complaint</th>
              <th scope="col">Weight (kg)</th>
              <th scope="col">Assessment</th>
              <th scope="col" aria-label="Actions"></th>
            </tr>
          </thead>
          <tbody>
            {pageData.map((visit) => (
              <tr key={visit._id}>
                <td>{formatDate(visit.visit_date)}</td>
                <td>
                  {visit.chief_complaint ?? (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td>
                  {visit.weight_kg != null ? (
                    visit.weight_kg
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td>
                  <AssessmentCell text={visit.assessment} />
                </td>
                <td className="text-end">
                  <button
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => handleDownloadPDF(visit._id)}
                    disabled={downloadingId === visit._id}
                    aria-label={`Download visit summary PDF for ${formatDate(visit.visit_date)}`}
                  >
                    {downloadingId === visit._id ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm me-1"
                          aria-hidden="true"
                        />
                        Generating…
                      </>
                    ) : (
                      <>
                        <i
                          className="bi bi-file-earmark-pdf me-1"
                          aria-hidden="true"
                        />
                        Summary
                      </>
                    )}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="p-3">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={totalItems}
          perPage={10}
        />
      </div>
    </>
  );
};

const PrescriptionsTab = ({ petId }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    portalApi
      .getPrescriptions(petId)
      .then((res) => {
        if (!cancelled) setData(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load prescriptions.");
      });
    return () => {
      cancelled = true;
    };
  }, [petId]);

  const { page, setPage, pageData, totalPages, totalItems } =
    usePagination(data);

  if (error) return <ErrorAlert error={error} />;
  if (!data) return <LoadingSpinner message="Loading prescriptions…" />;
  if (data.length === 0)
    return <p className="text-muted py-2">No prescriptions on record.</p>;
  return (
    <>
      <div className="table-responsive">
        <table
          className="table table-hover align-middle mb-0"
          aria-label="Prescriptions"
        >
          <thead className="table-light">
            <tr>
              <th scope="col">Medication</th>
              <th scope="col">Dosage</th>
              <th scope="col">Frequency</th>
              <th scope="col">Route</th>
              <th scope="col">Qty</th>
              <th scope="col">Refills</th>
              <th scope="col">Start</th>
              <th scope="col">End</th>
              <th scope="col">Prescribed By</th>
            </tr>
          </thead>
          <tbody>
            {pageData.map((rx) => (
              <tr key={rx._id}>
                <td>{rx.medication_name}</td>
                <td>{rx.dosage}</td>
                <td>{rx.frequency}</td>
                <td>{capitalize(rx.route ?? "")}</td>
                <td>{rx.quantity}</td>
                <td>{rx.refills ?? 0}</td>
                <td>{formatDate(rx.start_date)}</td>
                <td>{formatDate(rx.end_date)}</td>
                <td>
                  {rx.prescribed_by_name ?? (
                    <span className="text-muted">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="p-3">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={totalItems}
          perPage={10}
        />
      </div>
    </>
  );
};

const LabOrdersTab = ({ petId }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    portalApi
      .getLabOrders(petId)
      .then((res) => {
        if (!cancelled) setData(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load lab orders.");
      });
    return () => {
      cancelled = true;
    };
  }, [petId]);

  const { page, setPage, pageData, totalPages, totalItems } =
    usePagination(data);

  if (error) return <ErrorAlert error={error} />;
  if (!data) return <LoadingSpinner message="Loading lab orders…" />;
  if (data.length === 0)
    return <p className="text-muted py-2">No lab orders on record.</p>;
  return (
    <>
      <div className="table-responsive">
        <table
          className="table table-hover align-middle mb-0"
          aria-label="Lab Orders"
        >
          <thead className="table-light">
            <tr>
              <th scope="col">Test</th>
              <th scope="col">Status</th>
              <th scope="col">Collected</th>
              <th scope="col">Resulted</th>
              <th scope="col">Result</th>
              <th scope="col">Reference Range</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {pageData.map((order) => {
              const statusLabels = {
                pending: "Pending",
                final: "Final",
                corrected: "Corrected",
              };
              const statusLabel = statusLabels[order.status] ?? order.status;
              return (
                <tr key={order._id}>
                  <td>{order.test_name}</td>
                  <td>{statusLabel}</td>
                  <td>{formatDate(order.collected_at)}</td>
                  <td>{formatDate(order.resulted_at)}</td>
                  <td>
                    {order.result_value ? (
                      `${order.result_value}${order.unit ? ` ${order.unit}` : ""}`
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    {order.reference_range ?? (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    {order.notes ?? <span className="text-muted">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="p-3">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={totalItems}
          perPage={10}
        />
      </div>
    </>
  );
};

const DiagnosesTab = ({ petId }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    portalApi
      .getDiagnoses(petId)
      .then((res) => {
        if (!cancelled) setData(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load diagnoses.");
      });
    return () => {
      cancelled = true;
    };
  }, [petId]);

  const { page, setPage, pageData, totalPages, totalItems } =
    usePagination(data);

  if (error) return <ErrorAlert error={error} />;
  if (!data) return <LoadingSpinner message="Loading diagnoses…" />;
  if (data.length === 0)
    return <p className="text-muted py-2">No diagnoses on record.</p>;
  return (
    <>
      <div className="table-responsive">
        <table
          className="table table-hover align-middle mb-0"
          aria-label="Diagnoses"
        >
          <thead className="table-light">
            <tr>
              <th scope="col">Description</th>
              <th scope="col">Code</th>
              <th scope="col">Nature</th>
              <th scope="col">Status</th>
              <th scope="col">Diagnosed</th>
              <th scope="col">Resolved</th>
              <th scope="col">Diagnosed By</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {pageData.map((dx) => (
              <tr key={dx._id}>
                <td>{dx.description}</td>
                <td>{dx.code ?? <span className="text-muted">—</span>}</td>
                <td>{capitalize(dx.nature ?? "")}</td>
                <td>{capitalize(dx.status ?? "")}</td>
                <td>{formatDate(dx.diagnosed_at)}</td>
                <td>{formatDate(dx.resolved_at)}</td>
                <td>
                  {dx.diagnosed_by_name ?? (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td>{dx.notes ?? <span className="text-muted">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="p-3">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={totalItems}
          perPage={10}
        />
      </div>
    </>
  );
};

const ServicesTab = ({ petId }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let cancelled = false;
    portalApi
      .getServiceItems(petId)
      .then((res) => {
        if (!cancelled) setData(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load services.");
      });
    return () => {
      cancelled = true;
    };
  }, [petId]);

  const { page, setPage, pageData, totalPages, totalItems } =
    usePagination(data);

  if (error) return <ErrorAlert error={error} />;
  if (!data) return <LoadingSpinner message="Loading services…" />;
  if (data.length === 0)
    return <p className="text-muted py-2">No services on record.</p>;
  return (
    <>
      <div className="table-responsive">
        <table
          className="table table-hover align-middle mb-0"
          aria-label="Services"
        >
          <thead className="table-light">
            <tr>
              <th scope="col">Service</th>
              <th scope="col">Date</th>
              <th scope="col">Qty</th>
              <th scope="col">Unit Price</th>
              <th scope="col">Total</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {pageData.map((svc) => (
              <tr key={svc._id}>
                <td>{svc.service_name}</td>
                <td>{formatDate(svc.createdAt)}</td>
                <td>{svc.quantity}</td>
                <td>{fmt$.format(svc.unit_price ?? 0)}</td>
                <td>{fmt$.format(svc.total_amount ?? 0)}</td>
                <td>{svc.is_posted ? "Billed" : "Pending"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="p-3">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={totalItems}
          perPage={10}
        />
      </div>
    </>
  );
};

const TABS = [
  { key: "appointments", label: "Appointments", icon: "bi-calendar-check" },
  { key: "visits", label: "Visit Summaries", icon: "bi-clipboard2-pulse" },
  { key: "diagnoses", label: "Diagnoses", icon: "bi-bandaid" },
  { key: "prescriptions", label: "Prescriptions", icon: "bi-capsule" },
  { key: "lab-orders", label: "Lab Orders", icon: "bi-eyedropper" },
  { key: "vaccinations", label: "Vaccinations", icon: "bi-shield-plus" },
  { key: "services", label: "Services", icon: "bi-list-check" },
];

const TAB_COMPONENTS = {
  appointments: AppointmentsTab,
  vaccinations: VaccinationsTab,
  visits: VisitsTab,
  diagnoses: DiagnosesTab,
  prescriptions: PrescriptionsTab,
  "lab-orders": LabOrdersTab,
  services: ServicesTab,
};

const HealthRecordsTabs = ({ petId }) => {
  const [activeTab, setActiveTab] = useState("appointments");
  const TabPanel = TAB_COMPONENTS[activeTab];
  return (
    <div className="card">
      <div className="card-header p-0">
        <ul
          role="tablist"
          aria-label="Health records"
          className="nav nav-underline nav-fill px-3 pt-2 flex-nowrap overflow-auto"
        >
          {TABS.map(({ key, label, icon }) => (
            <li key={key} className="nav-item" role="presentation">
              <button
                type="button"
                role="tab"
                id={`tab-${key}`}
                aria-selected={activeTab === key}
                aria-controls={`panel-${key}`}
                className={`nav-link${activeTab === key ? " active" : ""}`}
                onClick={() => setActiveTab(key)}
                style={{ whiteSpace: "nowrap" }}
              >
                <i className={`bi ${icon} me-1`} aria-hidden="true" />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div
        role="tabpanel"
        id={`panel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        className="card-body"
      >
        <TabPanel key={`${activeTab}-${petId}`} petId={petId} />
      </div>
    </div>
  );
};

const PetHealthSummaryPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pet, setPet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getPatientById(id)
      .then((res) => {
        if (cancelled) return;
        setPet(res.data);
        document.title = `${res.data.name} — OpenVetra`;
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.response?.status === 403 || err?.response?.status === 404) {
          navigate("/portal/pets", { replace: true });
        } else {
          setError("Failed to load pet details. Please try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  if (loading) return <LoadingSpinner message="Loading pet details…" />;
  if (error) return <ErrorAlert error={error} />;
  if (!pet) return null;

  const hs = pet.health_summary;

  return (
    <div>
      {/* Back link */}
      <nav aria-label="Back navigation" className="mb-3">
        <Link to="/portal/pets" className="text-decoration-none small">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          My Pets
        </Link>
      </nav>

      {/* Pet header */}
      <div className="d-flex align-items-center gap-3 mb-4">
        {/* Photo */}
        <div
          className="rounded-circle flex-shrink-0 overflow-hidden d-flex align-items-center justify-content-center"
          style={{
            width: 72,
            height: 72,
            background: pet.photo_url ? "transparent" : "rgba(98,89,202,0.25)",
          }}
          aria-hidden="true"
        >
          {pet.photo_url ? (
            <img
              src={pet.photo_url}
              alt=""
              style={{ width: 72, height: 72, objectFit: "cover" }}
            />
          ) : (
            <i
              className="bi bi-paw-fill"
              style={{ fontSize: "1.8rem", color: "#6259ca" }}
            />
          )}
        </div>

        <div>
          <h1 className="h2 mb-0">{pet.name}</h1>
          <p className="mb-0" style={{ color: "#595959" }}>
            {capitalize(pet.species)}
            {pet.breed ? ` — ${pet.breed}` : ""}
          </p>
        </div>
        {pet.is_deceased && (
          <span className="small ms-auto" style={{ color: "#595959" }}>
            Deceased
          </span>
        )}
      </div>

      {/* Pet info card */}
      <div className="card mb-4">
        <div className="card-header fw-semibold">Patient Information</div>
        <div className="card-body">
          <dl className="row mb-0 small">
            <dt className="col-sm-4">Sex</dt>
            <dd className="col-sm-8">
              {capitalize(pet.sex) || "Unknown"}
              {pet.is_altered ? " (altered)" : ""}
            </dd>

            {pet.date_of_birth ? (
              <>
                <dt className="col-sm-4">Date of Birth</dt>
                <dd className="col-sm-8">{formatDate(pet.date_of_birth)}</dd>
              </>
            ) : pet.approximate_age ? (
              <>
                <dt className="col-sm-4">Approximate Age</dt>
                <dd className="col-sm-8">{pet.approximate_age}</dd>
              </>
            ) : null}

            {pet.color && (
              <>
                <dt className="col-sm-4">Color</dt>
                <dd className="col-sm-8">{pet.color}</dd>
              </>
            )}

            {pet.microchip_number && (
              <>
                <dt className="col-sm-4">Microchip</dt>
                <dd className="col-sm-8">{pet.microchip_number}</dd>
              </>
            )}

            {pet.is_deceased && pet.deceased_date && (
              <>
                <dt className="col-sm-4">Deceased Date</dt>
                <dd className="col-sm-8">{formatDate(pet.deceased_date)}</dd>
              </>
            )}
          </dl>
        </div>
      </div>

      {/* Health summary cards */}
      <h2 className="h5 mb-3">Health Summary</h2>
      <div className="row g-3 mb-4">
        {/* Next Appointment */}
        <div className="col-12 col-md-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="h6 card-title text-muted text-uppercase small mb-2">
                Next Appointment
              </h3>
              {hs?.next_appointment ? (
                <>
                  <p className="fw-semibold mb-1">
                    {new Date(hs.next_appointment.scheduled_at).toLocaleString(
                      "en-US",
                      { dateStyle: "medium", timeStyle: "short" },
                    )}
                  </p>
                  {hs.next_appointment.appointment_type && (
                    <p className="small mb-1">
                      {capitalize(hs.next_appointment.appointment_type)}
                    </p>
                  )}
                  {hs.next_appointment.location && (
                    <p className="small text-muted mb-0">
                      {hs.next_appointment.location.name}
                      {hs.next_appointment.location.city
                        ? `, ${hs.next_appointment.location.city}`
                        : ""}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-muted small mb-0">
                  No upcoming appointments
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Vaccinations */}
        <div className="col-12 col-md-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="h6 card-title text-muted text-uppercase small mb-2">
                Vaccinations
              </h3>
              {(hs?.overdue_vaccinations?.length ?? 0) === 0 &&
              (hs?.upcoming_vaccinations?.length ?? 0) === 0 ? (
                <p className="text-muted small mb-0">
                  None overdue or due soon
                </p>
              ) : (
                <ul className="list-unstyled mb-0 small">
                  {hs.overdue_vaccinations?.map((v, i) => (
                    <li key={i} className="mb-1">
                      <span className="text-danger fw-semibold me-1">
                        Overdue:
                      </span>
                      {v.vaccine_name}
                      <span className="text-muted ms-1">
                        — {formatDate(v.due_date)}
                      </span>
                    </li>
                  ))}
                  {hs.upcoming_vaccinations?.map((v, i) => (
                    <li key={`u${i}`} className="mb-1">
                      <span className="fw-semibold me-1">Due:</span>
                      {v.vaccine_name}
                      <span className="text-muted ms-1">
                        — {formatDate(v.due_date)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Prescriptions */}
        <div className="col-12 col-md-4">
          <div className="card h-100">
            <div className="card-body">
              <h3 className="h6 card-title text-muted text-uppercase small mb-2">
                Prescriptions
              </h3>
              {(hs?.expired_prescriptions?.length ?? 0) === 0 &&
              (hs?.expiring_soon_prescriptions?.length ?? 0) === 0 ? (
                <p className="text-muted small mb-0">
                  None expired or expiring soon
                </p>
              ) : (
                <ul className="list-unstyled mb-0 small">
                  {hs.expired_prescriptions?.map((p, i) => (
                    <li key={i} className="mb-1">
                      <span className="text-danger fw-semibold me-1">
                        Expired:
                      </span>
                      {p.medication_name}
                      <span className="text-muted ms-1">
                        — {formatDate(p.end_date)}
                      </span>
                    </li>
                  ))}
                  {hs.expiring_soon_prescriptions?.map((p, i) => (
                    <li key={`e${i}`} className="mb-1">
                      <span className="fw-semibold me-1">Expiring:</span>
                      {p.medication_name}
                      <span className="text-muted ms-1">
                        — {formatDate(p.end_date)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Health Records tabs */}
      <h2 className="h5 mb-3">Health Records</h2>
      <HealthRecordsTabs petId={id} />
    </div>
  );
};

export default PetHealthSummaryPage;

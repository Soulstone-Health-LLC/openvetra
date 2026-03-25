import { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as clientsApi from "../../../api/clients.js";
import * as patientsApi from "../../../api/patients.js";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "patients", label: "Patients" },
];

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

// ─── tab panels ───────────────────────────────────────────────────────────────

const OverviewTab = ({ client }) => {
  const address = [
    client.address_line1,
    client.address_line2,
    [client.city, client.state].filter(Boolean).join(", "),
    client.zip_code,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="row g-3">
      <div className="col-sm-6 col-md-4">
        <div className="fw-semibold small">Email</div>
        <div>
          {client.email ? (
            <a href={`mailto:${client.email}`} className="btn-link">
              {client.email}
            </a>
          ) : (
            "—"
          )}
        </div>
      </div>
      <div className="col-sm-6 col-md-4">
        <div className="fw-semibold small">Phone</div>
        <div>
          {client.phone ? (
            <a href={`tel:${client.phone}`} className="btn-link">
              {client.phone}
            </a>
          ) : (
            "—"
          )}
        </div>
      </div>
      <div className="col-sm-6 col-md-4">
        <div className="fw-semibold small">Portal Access</div>
        <div>
          {client.portal_user_id ? (
            <span className="text-success small">
              <i
                className="bi bi-check-circle-fill text-success me-1"
                aria-hidden="true"
              />
              Active
            </span>
          ) : (
            <span className="text-muted small">
              <i
                className="bi bi-dash-circle text-muted me-1"
                aria-hidden="true"
              />
              None
            </span>
          )}
        </div>
      </div>
      {address && (
        <div className="col-12">
          <div className="fw-semibold small">Address</div>
          <div className="text-preserve">{address}</div>
        </div>
      )}
      {client.notes && (
        <div className="col-12">
          <div className="fw-semibold small">Notes</div>
          <div className="text-preserve">{client.notes}</div>
        </div>
      )}
    </div>
  );
};

const PatientsTab = ({ patients }) => {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(patients.length / PAGE_SIZE));
  const paginated = patients.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (patients.length === 0) {
    return (
      <p className="text-center py-3">No patients linked to this client.</p>
    );
  }

  return (
    <>
      <div className="table-responsive">
        <table className="table table-hover mb-0" aria-label="Linked patients">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Species</th>
              <th scope="col">Breed</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((p) => (
              <tr key={p._id}>
                <td>
                  <Link
                    to={`/admin/patients/${p._id}`}
                    className="btn-link fw-semibold"
                  >
                    {p.name}
                  </Link>
                </td>
                <td>{capitalize(p.species) || "—"}</td>
                <td>{p.breed || "—"}</td>
                <td>
                  {p.is_deceased ? (
                    <div>
                      <span className="badge bg-secondary">Deceased</span>
                      {p.deceased_date && (
                        <div className="text-muted small mt-1">
                          {new Date(p.deceased_date).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  ) : p.is_active !== false ? (
                    <span className="badge bg-success">Active</span>
                  ) : (
                    <span className="badge bg-secondary">Inactive</span>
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
          totalItems={patients.length}
          perPage={PAGE_SIZE}
        />
      </div>
    </>
  );
};

// ─── main page ────────────────────────────────────────────────────────────────

const ClientDetailPage = () => {
  const { id } = useParams();

  const [client, setClient] = useState(null);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [actioning, setActioning] = useState(false);
  const [confirm, setConfirm] = useState(null); // { title, message, onConfirm, variant?, confirmLabel? }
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

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [clientRes, patientsRes] = await Promise.all([
          clientsApi.getById(id),
          patientsApi.getByClient(id),
        ]);
        if (cancelled) return;
        setClient(clientRes.data);
        setPatients(patientsRes.data ?? []);
      } catch {
        if (!cancelled) setError("Failed to load client.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();

    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
    };
  }, [id]);

  // ── status toggles ────────────────────────────────────────────────────────

  const handleDeactivate = () => {
    setConfirm({
      title: "Deactivate Client",
      message:
        "Deactivate this client? They will no longer appear in active searches.",
      confirmLabel: "Deactivate",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          const res = await clientsApi.deactivate(id);
          setClient(res.data);
          toast.success("Client deactivated.");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to deactivate client.",
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  const handleActivate = () => {
    setConfirm({
      title: "Activate Client",
      message: "Activate this client?",
      confirmLabel: "Activate",
      variant: "success",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          const res = await clientsApi.activate(id);
          setClient(res.data);
          toast.success("Client activated.");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to activate client.",
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  const handleInvitePortal = () => {
    setConfirm({
      title: "Invite to Portal",
      message: "Send a portal invitation to this client?",
      confirmLabel: "Send Invitation",
      variant: "primary",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          await clientsApi.invitePortal(id);
          toast.success("Portal invitation sent.");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to send invitation.",
          );
        } finally {
          setActioning(false);
        }
      },
    });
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

  if (error || !client) {
    return (
      <div className="alert alert-danger" role="alert">
        <i
          className="bi bi-exclamation-triangle-fill me-2"
          aria-hidden="true"
        />
        {error ?? "Client not found."}
      </div>
    );
  }

  const fullName = `${client.first_name} ${client.last_name}`;
  const isActive = client.is_active !== false;

  return (
    <div>
      {/* ── breadcrumb ────────────────────────────────────────── */}
      <nav aria-label="breadcrumb" className="mb-3">
        <ol className="breadcrumb mb-0">
          <li className="breadcrumb-item">
            <Link to="/admin/clients" className="btn-link">
              Clients
            </Link>
          </li>
          <li className="breadcrumb-item active" aria-current="page">
            {fullName}
          </li>
        </ol>
      </nav>

      {/* ── client header card ────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap">
            <div>
              <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                <h1 className="h3 mb-0">{fullName}</h1>
                {!isActive && (
                  <span className="badge bg-secondary">Inactive</span>
                )}
              </div>
              <div className="d-flex gap-4 flex-wrap small">
                {client.email && (
                  <span>
                    <i className="bi bi-envelope me-1" aria-hidden="true" />
                    <a href={`mailto:${client.email}`} className="btn-link">
                      {client.email}
                    </a>
                  </span>
                )}
                {client.phone && (
                  <span>
                    <i className="bi bi-telephone me-1" aria-hidden="true" />
                    <a href={`tel:${client.phone}`} className="btn-link">
                      {client.phone}
                    </a>
                  </span>
                )}
                {(client.city || client.state) && (
                  <span>
                    <i className="bi bi-geo-alt me-1" aria-hidden="true" />
                    {[client.city, client.state].filter(Boolean).join(", ")}
                  </span>
                )}
              </div>
            </div>

            {/* Action buttons */}
            <div className="d-flex gap-2 flex-wrap flex-shrink-0">
              {!client.portal_user_id && isActive && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary btn-min-w"
                  onClick={handleInvitePortal}
                  disabled={actioning}
                >
                  <i className="bi bi-envelope me-1" aria-hidden="true" />
                  Invite to Portal
                </button>
              )}
              <Link
                to={`/admin/clients/${id}/edit`}
                className="btn btn-sm btn-primary btn-min-w"
              >
                <i className="bi bi-pencil me-1" aria-hidden="true" />
                Edit
              </Link>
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
                  {isActive ? (
                    <li>
                      <button
                        type="button"
                        className="dropdown-item text-danger"
                        onClick={() => {
                          setMenuOpen(false);
                          handleDeactivate();
                        }}
                        disabled={actioning}
                      >
                        Deactivate
                      </button>
                    </li>
                  ) : (
                    <li>
                      <button
                        type="button"
                        className="dropdown-item text-success"
                        onClick={() => {
                          setMenuOpen(false);
                          handleActivate();
                        }}
                        disabled={actioning}
                      >
                        Activate
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── tabs ──────────────────────────────────────────────── */}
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
                  {key === "patients" && patients.length > 0 && (
                    <span className="badge bg-secondary ms-2">
                      {patients.length}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="card-body">
          {activeTab === "overview" && <OverviewTab client={client} />}
          {activeTab === "patients" && <PatientsTab patients={patients} />}
        </div>
      </div>

      {/* ── confirmation modal ────────────────────────────────── */}
      {confirm && (
        <ConfirmModal
          show={!!confirm}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant ?? "danger"}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
};

export default ClientDetailPage;

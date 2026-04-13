import { useState, useEffect, useRef } from "react";
import { Modal } from "bootstrap";
import { useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as clientsApi from "../../../api/clients.js";
import * as patientsApi from "../../../api/patients.js";
import * as usersApi from "../../../api/users.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;

// ─── CreatePortalAccountModal ─────────────────────────────────────────────────

const CreatePortalAccountModal = ({ show, client, onClose, onSuccess }) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);
  const [form, setForm] = useState({ password: "", confirm_password: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (show) {
      setForm({ password: "", confirm_password: "" });
      setErrors({});
      setApiError(null);
      setSaving(false);
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, client]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((p) => ({ ...p, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.password) errs.password = "Password is required.";
    if (!form.confirm_password)
      errs.confirm_password = "Please confirm the password.";
    else if (form.password !== form.confirm_password)
      errs.confirm_password = "Passwords do not match.";
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    setApiError(null);
    try {
      const res = await clientsApi.createPortalAccount(client._id, {
        email: client.email,
        password: form.password,
      });
      onSuccess(res.data);
    } catch (err) {
      setApiError(
        err?.response?.data?.message ?? "Failed to create portal account.",
      );
      setSaving(false);
    }
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="createPortalModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <div className="modal-header">
            <h5 className="modal-title" id="createPortalModalLabel">
              Create Portal Account
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label="Close"
            />
          </div>
          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-body">
              {apiError && (
                <div className="alert alert-danger py-2" role="alert">
                  {apiError}
                </div>
              )}
              <p className="text-muted small mb-3">
                A portal account will be created for{" "}
                <strong>{client?.email}</strong>.
              </p>
              <div className="mb-3">
                <label htmlFor="cp-password" className="form-label">
                  Password{" "}
                  <span className="text-danger" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="cp-password"
                  name="password"
                  type="password"
                  className={`form-control${errors.password ? " is-invalid" : ""}`}
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                />
                {errors.password && (
                  <div className="invalid-feedback">{errors.password}</div>
                )}
              </div>
              <div className="mb-3">
                <label htmlFor="cp-confirm" className="form-label">
                  Confirm password{" "}
                  <span className="text-danger" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="cp-confirm"
                  name="confirm_password"
                  type="password"
                  className={`form-control${errors.confirm_password ? " is-invalid" : ""}`}
                  value={form.confirm_password}
                  onChange={handleChange}
                  autoComplete="new-password"
                />
                {errors.confirm_password && (
                  <div className="invalid-feedback">
                    {errors.confirm_password}
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                      aria-hidden="true"
                    />
                    Creating…
                  </>
                ) : (
                  "Create Account"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// ─── PortalPasswordModal ──────────────────────────────────────────────────────

const PortalPasswordModal = ({ show, userId, onClose }) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);
  const [form, setForm] = useState({ password: "", confirm_password: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (show) {
      setForm({ password: "", confirm_password: "" });
      setErrors({});
      setApiError(null);
      setSaving(false);
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((p) => ({ ...p, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.password) errs.password = "Password is required.";
    if (!form.confirm_password)
      errs.confirm_password = "Please confirm the password.";
    else if (form.password !== form.confirm_password)
      errs.confirm_password = "Passwords do not match.";
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    setApiError(null);
    try {
      await usersApi.adminResetPassword(userId, {
        new_password: form.password,
      });
      toast.success("Portal password reset.");
      onClose();
    } catch (err) {
      setApiError(err?.response?.data?.message ?? "Failed to reset password.");
      setSaving(false);
    }
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="portalPwModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <div className="modal-header">
            <h5 className="modal-title" id="portalPwModalLabel">
              Reset Portal Password
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label="Close"
            />
          </div>
          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-body">
              {apiError && (
                <div className="alert alert-danger py-2" role="alert">
                  {apiError}
                </div>
              )}
              <div className="mb-3">
                <label htmlFor="pp-password" className="form-label">
                  New password{" "}
                  <span className="text-danger" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="pp-password"
                  name="password"
                  type="password"
                  className={`form-control${errors.password ? " is-invalid" : ""}`}
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                />
                {errors.password && (
                  <div className="invalid-feedback">{errors.password}</div>
                )}
              </div>
              <div className="mb-3">
                <label htmlFor="pp-confirm" className="form-label">
                  Confirm password{" "}
                  <span className="text-danger" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="pp-confirm"
                  name="confirm_password"
                  type="password"
                  className={`form-control${errors.confirm_password ? " is-invalid" : ""}`}
                  value={form.confirm_password}
                  onChange={handleChange}
                  autoComplete="new-password"
                />
                {errors.confirm_password && (
                  <div className="invalid-feedback">
                    {errors.confirm_password}
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-warning"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                      aria-hidden="true"
                    />
                    Saving…
                  </>
                ) : (
                  "Reset Password"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "patients", label: "Patients" },
];

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

// ─── tab panels ───────────────────────────────────────────────────────────────

const OverviewTab = ({
  client,
  onCreatePortalAccount,
  onRevokePortal,
  onResetPortalPassword,
  actioning,
}) => {
  const address = [
    client.address_line1,
    client.address_line2,
    [client.city, client.state].filter(Boolean).join(", "),
    client.zip_code,
  ]
    .filter(Boolean)
    .join("\n");

  const isActive = client.is_active !== false;

  return (
    <div className="d-flex flex-column gap-4">
      {/* ── contact details ─────────────────────────────────── */}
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

      {/* ── portal access section ────────────────────────────── */}
      <div className="border rounded p-3">
        <div className="fw-semibold mb-2">Portal Access</div>
        {client.portal_user_id ? (
          <div className="d-flex align-items-center justify-content-between gap-3 flex-wrap">
            <span className="text-success small">
              <i className="bi bi-check-circle-fill me-1" aria-hidden="true" />
              Active — client has a portal account
            </span>
            <div className="d-flex gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={onResetPortalPassword}
                disabled={actioning}
              >
                <i className="bi bi-key me-1" aria-hidden="true" />
                Reset Password
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                onClick={onRevokePortal}
                disabled={actioning}
              >
                <i className="bi bi-person-dash me-1" aria-hidden="true" />
                Revoke Access
              </button>
            </div>
          </div>
        ) : (
          <div className="d-flex align-items-center justify-content-between gap-3 flex-wrap">
            <span className="text-muted small">
              <i className="bi bi-dash-circle me-1" aria-hidden="true" />
              No portal account — client cannot log in to the portal
            </span>
            {isActive && (
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={onCreatePortalAccount}
                disabled={actioning}
              >
                <i className="bi bi-person-plus me-1" aria-hidden="true" />
                Create Portal Account
              </button>
            )}
          </div>
        )}
      </div>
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
  const [portalModal, setPortalModal] = useState(null); // null | "create" | "resetPw"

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

  const handleRevokePortal = () => {
    setConfirm({
      title: "Revoke Portal Access",
      message:
        "Remove portal access for this client? Their portal account will be deactivated.",
      confirmLabel: "Revoke Access",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          const res = await clientsApi.revokePortalAccount(id);
          setClient(res.data);
          toast.success("Portal access revoked.");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to revoke portal access.",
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
                  onClick={() => setPortalModal("create")}
                  disabled={actioning}
                >
                  <i className="bi bi-person-plus me-1" aria-hidden="true" />
                  Create Portal Account
                </button>
              )}
              <Link
                to={`/admin/ledger/statement/client/${id}`}
                className="btn btn-sm btn-outline-secondary btn-min-w"
              >
                <i
                  className="bi bi-file-earmark-text me-1"
                  aria-hidden="true"
                />
                Statement
              </Link>
              <Link
                to={`/admin/clients/${id}/edit`}
                className="btn btn-sm btn-primary btn-min-w"
              >
                <i className="bi bi-pencil me-1" aria-hidden="true" />
                Edit
              </Link>
              <ActionMenu
                ariaLabel="More actions"
                disabled={actioning}
                items={[
                  isActive
                    ? {
                        label: "Deactivate",
                        onClick: handleDeactivate,
                        variant: "danger",
                      }
                    : {
                        label: "Activate",
                        onClick: handleActivate,
                        variant: "success",
                      },
                  ...(client.portal_user_id
                    ? [
                        {
                          label: "Reset Portal Password",
                          onClick: () => setPortalModal("resetPw"),
                        },
                        {
                          label: "Revoke Portal Access",
                          onClick: handleRevokePortal,
                          variant: "danger",
                        },
                      ]
                    : []),
                ]}
              />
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
          {activeTab === "overview" && (
            <OverviewTab
              client={client}
              actioning={actioning}
              onCreatePortalAccount={() => setPortalModal("create")}
              onRevokePortal={handleRevokePortal}
              onResetPortalPassword={() => setPortalModal("resetPw")}
            />
          )}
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

      {/* ── create portal account modal ───────────────────────── */}
      <CreatePortalAccountModal
        show={portalModal === "create"}
        client={client}
        onClose={() => setPortalModal(null)}
        onSuccess={(updated) => {
          setClient(updated);
          setPortalModal(null);
          toast.success("Portal account created.");
        }}
      />

      {/* ── reset portal password modal ───────────────────────── */}
      <PortalPasswordModal
        show={portalModal === "resetPw"}
        userId={client.portal_user_id}
        onClose={() => setPortalModal(null)}
      />
    </div>
  );
};

export default ClientDetailPage;

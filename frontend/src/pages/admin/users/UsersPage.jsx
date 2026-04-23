import { useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import { useAuth } from "../../../hooks/useAuth.js";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

const APP_ROLE_LABEL = { admin: "Admin", staff: "Staff" };
const STAFF_ROLE_LABEL = {
  veterinarian: "Veterinarian",
  "vet tech": "Vet Tech",
  "office staff": "Office Staff",
};

// ─── Reset Password Modal ─────────────────────────────────────────────────────

const ResetPasswordModal = ({ show, user, onClose, onSuccess }) => {
  const modalRef = useRef(null);
  const bsRef = useRef(null);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!modalRef.current) return;
    bsRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => bsRef.current?.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (show) {
      setPw("");
      setConfirm("");
      setError(null);
      bsRef.current?.show();
    } else {
      bsRef.current?.hide();
    }
  }, [show]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pw) return setError("New password is required.");
    if (pw !== confirm) return setError("Passwords do not match.");
    setSaving(true);
    setError(null);
    try {
      await usersApi.adminResetPassword(user._id, { new_password: pw });
      onSuccess(user._id);
      toast.success("Password reset successfully.");
      bsRef.current?.hide();
    } catch (err) {
      setError(err?.response?.data?.message ?? "Failed to reset password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex={-1}
      aria-labelledby="resetPasswordModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <div className="modal-header">
            <h5 className="modal-title" id="resetPasswordModalLabel">
              Reset Password — <span className="fw-normal">{user?.email}</span>
            </h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
              disabled={saving}
            />
          </div>
          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-body">
              {error && (
                <div className="alert alert-danger py-2" role="alert">
                  {error}
                </div>
              )}
              <div className="mb-3">
                <label htmlFor="rp-new-pw" className="form-label">
                  New password{" "}
                  <span className="text-danger" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="rp-new-pw"
                  type="password"
                  className="form-control"
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <div className="mb-0">
                <label htmlFor="rp-confirm-pw" className="form-label">
                  Confirm password{" "}
                  <span className="text-danger" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="rp-confirm-pw"
                  type="password"
                  className="form-control"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={saving}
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

// ─── main page ────────────────────────────────────────────────────────────────

const UsersPage = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [personByUserId, setPersonByUserId] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active");
  const [page, setPage] = useState(1);
  const [actioning, setActioning] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [usersRes, personsRes] = await Promise.all([
          usersApi.getAll({ app_role: "admin,staff" }),
          personsApi.getAll(),
        ]);
        if (cancelled) return;
        setUsers(usersRes.data ?? []);
        const map = {};
        for (const p of personsRes.data ?? []) {
          map[String(p.user_id)] = p;
        }
        setPersonByUserId(map);
      } catch {
        if (!cancelled) setError("Failed to load users.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── filtering ──────────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter === "active" && u.is_active === false) return false;
      if (statusFilter === "inactive" && u.is_active !== false) return false;
      if (roleFilter !== "all" && u.app_role !== roleFilter) return false;
      if (q) {
        const email = (u.email ?? "").toLowerCase();
        const person = personByUserId[String(u._id)];
        const name = (person?.display_name ?? "").toLowerCase();
        if (!email.includes(q) && !name.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, roleFilter, statusFilter, personByUserId]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // ── actions ────────────────────────────────────────────────────────────────

  const handleToggleActive = (u) => {
    const activating = u.is_active === false;
    setConfirm({
      title: activating ? "Activate User" : "Deactivate User",
      message: activating
        ? `Activate "${u.email}"?`
        : `Deactivate "${u.email}"? They will no longer be able to log in.`,
      confirmLabel: activating ? "Activate" : "Deactivate",
      variant: activating ? "success" : "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          const res = activating
            ? await usersApi.activate(u._id)
            : await usersApi.deactivate(u._id);
          setUsers((prev) =>
            prev.map((x) => (x._id === u._id ? { ...x, ...res.data } : x)),
          );
          toast.success(activating ? "User activated." : "User deactivated.");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ??
              (activating
                ? "Failed to activate user."
                : "Failed to deactivate user."),
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Users</h1>
        <Link to="/admin/users/new" className="btn btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add User
        </Link>
      </div>

      {/* ── filters ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-sm-6 col-md-4">
              <label htmlFor="user-search" className="form-label">
                Search
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="user-search"
                  type="search"
                  className="form-control"
                  placeholder="Name or email…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>
            <div className="col-sm-4 col-md-2">
              <label htmlFor="role-filter" className="form-label">
                Role
              </label>
              <select
                id="role-filter"
                className="form-select"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="admin">Admin</option>
                <option value="staff">Staff</option>
              </select>
            </div>
            <div className="col-sm-4 col-md-2">
              <label htmlFor="status-filter" className="form-label">
                Status
              </label>
              <select
                id="status-filter"
                className="form-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* ── error ─────────────────────────────────────────────── */}
      {error && (
        <div className="alert alert-danger" role="alert">
          <i
            className="bi bi-exclamation-triangle-fill me-2"
            aria-hidden="true"
          />
          {error}
        </div>
      )}

      {/* ── table ─────────────────────────────────────────────── */}
      <div className="card">
        <div className="card-body p-0">
          {loading ? (
            <div className="p-4 text-center">
              <div className="spinner-border" role="status">
                <span className="visually-hidden">Loading</span>
              </div>
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="table table-hover mb-0" aria-label="Users">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Email</th>
                      <th scope="col">App Role</th>
                      <th scope="col">Staff Role</th>
                      <th scope="col">Status</th>
                      <th scope="col">Password Changed</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-4 text-muted">
                          No users found.
                        </td>
                      </tr>
                    ) : (
                      paginated.map((u) => {
                        const person = personByUserId[String(u._id)];
                        const isSelf = u._id === currentUser?._id;
                        const actions = [
                          {
                            label: "Reset Password",
                            onClick: () => setResetTarget(u),
                          },
                        ];
                        if (!isSelf) {
                          actions.push({ type: "divider" });
                          actions.push(
                            u.is_active !== false
                              ? {
                                  label: "Deactivate",
                                  variant: "danger",
                                  onClick: () => handleToggleActive(u),
                                }
                              : {
                                  label: "Activate",
                                  variant: "success",
                                  onClick: () => handleToggleActive(u),
                                },
                          );
                        }
                        return (
                          <tr key={u._id}>
                            <td>
                              <Link
                                to={`/admin/users/${u._id}`}
                                className="btn-link fw-semibold"
                              >
                                {person?.display_name ?? (
                                  <span className="text-muted fst-italic fw-normal">
                                    {u.email}
                                  </span>
                                )}
                              </Link>
                            </td>
                            <td>{u.email}</td>
                            <td>{APP_ROLE_LABEL[u.app_role] ?? u.app_role}</td>
                            <td className="text-muted">
                              {person?.staff_role
                                ? (STAFF_ROLE_LABEL[person.staff_role] ??
                                  person.staff_role)
                                : "—"}
                            </td>
                            <td>
                              {u.is_active !== false ? "Active" : "Inactive"}
                            </td>
                            <td className="text-muted small">
                              {u.password_changed_at
                                ? new Date(
                                    u.password_changed_at,
                                  ).toLocaleDateString()
                                : "—"}
                            </td>
                            <td className="text-end">
                              <ActionMenu
                                ariaLabel={`Actions for ${u.email}`}
                                disabled={actioning}
                                items={actions}
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="p-3 border-top">
                  <Pagination
                    page={page}
                    totalPages={totalPages}
                    onPageChange={setPage}
                    totalItems={filtered.length}
                    perPage={PAGE_SIZE}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── modals ────────────────────────────────────────────── */}
      <ConfirmModal
        show={!!confirm}
        title={confirm?.title ?? ""}
        message={confirm?.message ?? ""}
        confirmLabel={confirm?.confirmLabel}
        variant={confirm?.variant}
        onConfirm={confirm?.onConfirm ?? (() => {})}
        onCancel={() => setConfirm(null)}
      />
      <ResetPasswordModal
        show={!!resetTarget}
        user={resetTarget}
        onClose={() => setResetTarget(null)}
        onSuccess={(userId) => {
          setUsers((prev) =>
            prev.map((u) =>
              u._id === userId
                ? { ...u, password_changed_at: new Date().toISOString() }
                : u,
            ),
          );
          setResetTarget(null);
        }}
      />
    </div>
  );
};

export default UsersPage;

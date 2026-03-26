import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as codesApi from "../../../api/codes.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

const CODE_TYPES = [
  { value: "diagnosis", label: "Diagnosis" },
  { value: "service", label: "Service" },
  { value: "vaccine", label: "Vaccine" },
  { value: "lab-test", label: "Lab Test" },
  { value: "medication", label: "Medication" },
];

const TYPE_LABEL = {
  diagnosis: "Diagnosis",
  service: "Service",
  vaccine: "Vaccine",
  "lab-test": "Lab Test",
  medication: "Medication",
};

// ─── main page ────────────────────────────────────────────────────────────────

const CodeCatalogPage = () => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active");
  const [page, setPage] = useState(1);
  const [actioning, setActioning] = useState(false);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await codesApi.getAll({ is_active: "all", as_of: "all" });
        if (!cancelled) setEntries(res.data ?? []);
      } catch {
        if (!cancelled) setError("Failed to load code catalog.");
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
    return entries.filter((e) => {
      if (typeFilter !== "all" && e.code_type !== typeFilter) return false;
      if (statusFilter === "active" && e.is_active === false) return false;
      if (statusFilter === "inactive" && e.is_active !== false) return false;
      if (q) {
        const code = (e.code ?? "").toLowerCase();
        const desc = (e.description ?? "").toLowerCase();
        const sys = (e.system ?? "").toLowerCase();
        if (!code.includes(q) && !desc.includes(q) && !sys.includes(q))
          return false;
      }
      return true;
    });
  }, [entries, search, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // ── actions ────────────────────────────────────────────────────────────────

  const handleToggleActive = (entry) => {
    const activating = entry.is_active === false;
    setConfirm({
      title: activating ? "Activate Code" : "Deactivate Code",
      message: activating
        ? `Activate "${entry.code}"? It will appear in clinical lookup lists.`
        : `Deactivate "${entry.code}"? It will be hidden from clinical lookup lists.`,
      confirmLabel: activating ? "Activate" : "Deactivate",
      variant: activating ? "success" : "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          const res = activating
            ? await codesApi.activate(entry._id)
            : await codesApi.deactivate(entry._id);
          setEntries((prev) =>
            prev.map((e) => (e._id === entry._id ? res.data : e)),
          );
          toast.success(activating ? "Code activated." : "Code deactivated.");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ??
              (activating
                ? "Failed to activate code."
                : "Failed to deactivate code."),
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  const handleDelete = (entry) => {
    setConfirm({
      title: "Delete Code",
      message: `Permanently delete "${entry.code}"? This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          await codesApi.remove(entry._id);
          setEntries((prev) => prev.filter((e) => e._id !== entry._id));
          toast.success("Code deleted.");
        } catch (err) {
          toast.error(err?.response?.data?.message ?? "Failed to delete code.");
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
        <h1 className="h3 mb-0">Code Catalog</h1>
        <Link to="/admin/codes/new" className="btn btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Code
        </Link>
      </div>

      {/* ── filters ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-sm-6 col-md-4">
              <label htmlFor="code-search" className="form-label">
                Search
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="code-search"
                  type="search"
                  className="form-control"
                  placeholder="Code, description, or system…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>
            <div className="col-sm-4 col-md-3">
              <label htmlFor="type-filter" className="form-label">
                Type
              </label>
              <select
                id="type-filter"
                className="form-select"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Types</option>
                {CODE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-sm-3 col-md-2">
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

      {/* ── list ──────────────────────────────────────────────── */}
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
                <table
                  className="table table-hover mb-0"
                  aria-label="Code Catalog"
                >
                  <thead>
                    <tr>
                      <th scope="col">Type</th>
                      <th scope="col">Code</th>
                      <th scope="col">System</th>
                      <th scope="col">Description</th>
                      <th scope="col" className="text-end">
                        Amount
                      </th>
                      <th scope="col">Status</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-4">
                          No codes found.
                        </td>
                      </tr>
                    ) : (
                      paginated.map((e) => (
                        <tr key={e._id}>
                          <td>{TYPE_LABEL[e.code_type] ?? e.code_type}</td>
                          <td className="fw-semibold">
                            <Link
                              to={`/admin/codes/${e._id}`}
                              className="btn btn-link p-0 fw-semibold text-start"
                            >
                              {e.code}
                            </Link>
                          </td>
                          <td>{e.system ?? "—"}</td>
                          <td
                            className="text-truncate"
                            style={{ maxWidth: "280px" }}
                          >
                            {e.description}
                          </td>
                          <td className="text-end">
                            {e.amount !== undefined && e.amount !== null
                              ? `$${e.amount.toFixed(2)}`
                              : "—"}
                          </td>
                          <td>
                            {e.is_active !== false ? (
                              <span className="badge bg-success">Active</span>
                            ) : (
                              <span className="badge bg-secondary">
                                Inactive
                              </span>
                            )}
                          </td>
                          <td className="text-end" style={{ width: "48px" }}>
                            <ActionMenu
                              ariaLabel="Actions"
                              disabled={actioning}
                              items={[
                                e.is_active !== false
                                  ? {
                                      label: "Deactivate",
                                      onClick: () => handleToggleActive(e),
                                      variant: "danger",
                                    }
                                  : {
                                      label: "Activate",
                                      onClick: () => handleToggleActive(e),
                                      variant: "success",
                                    },
                                {
                                  label: "Delete",
                                  onClick: () => handleDelete(e),
                                  variant: "danger",
                                },
                              ]}
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* ── pagination ──────────────────────────────────── */}
              <div className="px-3 py-2 border-top">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  onPageChange={setPage}
                  totalItems={filtered.length}
                  perPage={PAGE_SIZE}
                />
              </div>
            </>
          )}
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

export default CodeCatalogPage;

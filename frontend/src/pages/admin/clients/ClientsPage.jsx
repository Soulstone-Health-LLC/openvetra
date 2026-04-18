import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import * as clientsApi from "../../../api/clients.js";
import Pagination from "../../../components/common/Pagination.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

// ─── main page ────────────────────────────────────────────────────────────────

const ClientsPage = () => {
  const [clients, setClients] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [page, setPage] = useState(1);

  const searchDebounceRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await clientsApi.getAll({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
        status: statusFilter,
      });
      const { data, total: t, pages } = res.data;
      setClients(data ?? []);
      setTotal(t ?? 0);
      setTotalPages(pages ?? 1);
    } catch {
      setError("Failed to load clients.");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);
    clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => setPage(1), 300);
  };
  const handleStatusChange = (e) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Clients</h1>
        <Link to="/admin/clients/new" className="btn btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Client
        </Link>
      </div>

      {/* ── filters ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-sm-6 col-md-4">
              <label htmlFor="client-search" className="form-label">
                Search
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="client-search"
                  type="search"
                  className="form-control"
                  placeholder="Name, email, or phone…"
                  value={search}
                  onChange={handleSearchChange}
                />
              </div>
            </div>
            <div className="col-sm-3 col-md-2">
              <label htmlFor="status-filter" className="form-label">
                Status
              </label>
              <select
                id="status-filter"
                className="form-select"
                value={statusFilter}
                onChange={handleStatusChange}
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

      {/* ── client list ───────────────────────────────────────── */}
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
                <table className="table table-hover mb-0" aria-label="Clients">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Email</th>
                      <th scope="col">Phone</th>
                      <th scope="col">City</th>
                      <th scope="col">Patients</th>
                      <th scope="col">Portal</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-4">
                          No clients found.
                        </td>
                      </tr>
                    ) : (
                      clients.map((c) => (
                        <tr key={c._id}>
                          <td>
                            <Link
                              to={`/admin/clients/${c._id}`}
                              className="btn-link fw-semibold"
                            >
                              {c.first_name} {c.last_name}
                            </Link>
                          </td>
                          <td>{c.email ?? "—"}</td>
                          <td>{c.phone ?? "—"}</td>
                          <td>{c.city ?? "—"}</td>
                          <td>{c.patient_count ?? 0}</td>
                          <td>
                            {c.portal_user_id ? (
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
                          </td>
                          <td>
                            {c.is_active !== false ? (
                              <span className="badge bg-success">Active</span>
                            ) : (
                              <span className="badge bg-secondary">
                                Inactive
                              </span>
                            )}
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
                  totalItems={total}
                  perPage={PAGE_SIZE}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClientsPage;

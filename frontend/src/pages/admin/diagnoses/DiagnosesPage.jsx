import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as diagnosesApi from "../../../api/diagnoses.js";
import * as patientsApi from "../../../api/patients.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import Pagination from "../../../components/common/Pagination.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

const STATUS_META = {
  working: { label: "Working", cls: "bg-primary" },
  confirmed: { label: "Confirmed", cls: "bg-success" },
  resolved: { label: "Resolved", cls: "bg-secondary" },
  "in error": { label: "In Error", cls: "bg-danger" },
};

const NATURE_LABELS = {
  acute: "Acute",
  chronic: "Chronic",
  "self-limiting": "Self-limiting",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const StatusBadge = ({ status }) => {
  const meta = STATUS_META[status] ?? { label: status, cls: "bg-secondary" };
  return <span className={`badge ${meta.cls}`}>{meta.label}</span>;
};

// ─── main page ────────────────────────────────────────────────────────────────

const DiagnosesPage = () => {
  const navigate = useNavigate();
  const [diagnoses, setDiagnoses] = useState([]);
  const [patientsMap, setPatientsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [natureFilter, setNatureFilter] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [dxRes, patientsRes] = await Promise.all([
          diagnosesApi.getAll(),
          patientsApi.getAll(),
        ]);
        if (cancelled) return;
        const map = {};
        (patientsRes.data ?? []).forEach((p) => {
          map[p._id] = p;
        });
        setPatientsMap(map);
        setDiagnoses(dxRes.data ?? []);
      } catch {
        if (!cancelled) setError("Failed to load diagnoses.");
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
    return diagnoses.filter((dx) => {
      if (statusFilter !== "all" && dx.status !== statusFilter) return false;
      if (natureFilter !== "all" && dx.nature !== natureFilter) return false;
      if (q) {
        const patient = patientsMap[dx.patient_id];
        const patName = (patient?.name ?? "").toLowerCase();
        const desc = (dx.description ?? "").toLowerCase();
        const code = (dx.code ?? "").toLowerCase();
        if (!patName.includes(q) && !desc.includes(q) && !code.includes(q))
          return false;
      }
      return true;
    });
  }, [diagnoses, patientsMap, search, statusFilter, natureFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const buildActions = (dx) => [
    {
      label: "Edit",
      onClick: () => navigate(`/admin/diagnoses/${dx._id}`),
    },
  ];

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Diagnoses</h1>
        <Link to="/admin/diagnoses/new" className="btn btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          New Diagnosis
        </Link>
      </div>

      {/* ── filters ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-sm-6 col-md-5">
              <label htmlFor="dx-search" className="form-label">
                Search
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="dx-search"
                  type="search"
                  className="form-control"
                  placeholder="Patient, description, or code…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>
            <div className="col-sm-4 col-md-3">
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
                <option value="all">All Statuses</option>
                <option value="working">Working</option>
                <option value="confirmed">Confirmed</option>
                <option value="resolved">Resolved</option>
                <option value="in error">In Error</option>
              </select>
            </div>
            <div className="col-sm-4 col-md-3">
              <label htmlFor="nature-filter" className="form-label">
                Nature
              </label>
              <select
                id="nature-filter"
                className="form-select"
                value={natureFilter}
                onChange={(e) => {
                  setNatureFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Natures</option>
                <option value="acute">Acute</option>
                <option value="chronic">Chronic</option>
                <option value="self-limiting">Self-limiting</option>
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
                <table
                  className="table table-hover mb-0"
                  aria-label="Diagnoses"
                >
                  <thead>
                    <tr>
                      <th scope="col">Patient</th>
                      <th scope="col">Description</th>
                      <th scope="col">Code</th>
                      <th scope="col">Nature</th>
                      <th scope="col">Status</th>
                      <th scope="col">Diagnosed</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-4">
                          No diagnoses found.
                        </td>
                      </tr>
                    ) : (
                      paginated.map((dx) => {
                        const patient = patientsMap[dx.patient_id];
                        return (
                          <tr key={dx._id}>
                            <td>
                              {patient ? (
                                <Link
                                  to={`/admin/patients/${dx.patient_id}`}
                                  className="btn btn-link p-0 fw-semibold text-start"
                                >
                                  {patient.name}
                                </Link>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td>
                              <Link
                                to={`/admin/diagnoses/${dx._id}`}
                                className="btn btn-link p-0 text-start"
                              >
                                {dx.description}
                              </Link>
                            </td>
                            <td>{dx.code || "—"}</td>
                            <td>{NATURE_LABELS[dx.nature] ?? "—"}</td>
                            <td>
                              <StatusBadge status={dx.status} />
                            </td>
                            <td>{formatDate(dx.diagnosed_at)}</td>
                            <td className="text-end" style={{ width: "48px" }}>
                              <ActionMenu
                                ariaLabel="Actions"
                                items={buildActions(dx)}
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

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
    </div>
  );
};

export default DiagnosesPage;

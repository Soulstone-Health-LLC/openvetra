import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import * as labResultsApi from "../../../api/labResults.js";
import * as patientsApi from "../../../api/patients.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import LabResultModal from "../../../components/visits/LabResultModal.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

const STATUS_META = {
  pending: {
    label: "Pending",
    style: { backgroundColor: "#0d6efd", color: "#fff" },
  },
  final: {
    label: "Final",
    style: { backgroundColor: "#198754", color: "#fff" },
  },
  corrected: {
    label: "Corrected",
    style: { backgroundColor: "#fd7e14", color: "#fff" },
  },
  "in error": {
    label: "In Error",
    style: { backgroundColor: "#dc3545", color: "#fff" },
  },
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const StatusBadge = ({ status }) => {
  const meta = STATUS_META[status] ?? {
    label: status,
    style: { backgroundColor: "#6c757d", color: "#fff" },
  };
  return (
    <span className="badge" style={meta.style}>
      {meta.label}
    </span>
  );
};

// ─── main page ────────────────────────────────────────────────────────────────

const LabResultsPage = () => {
  const [labResults, setLabResults] = useState([]);
  const [patientsMap, setPatientsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [modalShow, setModalShow] = useState(false);
  const [modalItem, setModalItem] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [lrRes, patientsRes] = await Promise.all([
          labResultsApi.getAll(),
          patientsApi.getAll(),
        ]);
        if (cancelled) return;
        const map = {};
        (patientsRes.data ?? []).forEach((p) => {
          map[p._id] = p;
        });
        setPatientsMap(map);
        setLabResults(lrRes.data ?? []);
      } catch {
        if (!cancelled) setError("Failed to load lab results.");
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
    return labResults.filter((lr) => {
      if (statusFilter !== "all" && lr.status !== statusFilter) return false;
      if (q) {
        const patient = patientsMap[lr.patient_id];
        const patName = (patient?.name ?? "").toLowerCase();
        const testName = (lr.test_name ?? "").toLowerCase();
        if (!patName.includes(q) && !testName.includes(q)) return false;
      }
      return true;
    });
  }, [labResults, patientsMap, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const buildActions = (lr) => [
    {
      label: "Edit",
      onClick: () => {
        setModalItem(lr);
        setModalShow(true);
      },
    },
  ];

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Lab Results</h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setModalItem(null);
            setModalShow(true);
          }}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          New Lab Result
        </button>
      </div>

      {/* ── filters ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-sm-6 col-md-6">
              <label htmlFor="lr-search" className="form-label">
                Search
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="lr-search"
                  type="search"
                  className="form-control"
                  placeholder="Patient or test name…"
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
                <option value="pending">Pending</option>
                <option value="final">Final</option>
                <option value="corrected">Corrected</option>
                <option value="in error">In Error</option>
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
                  aria-label="Lab Results"
                >
                  <thead>
                    <tr>
                      <th scope="col">Patient</th>
                      <th scope="col">Test Name</th>
                      <th scope="col">Result</th>
                      <th scope="col">Reference Range</th>
                      <th scope="col">Status</th>
                      <th scope="col">Resulted</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-4">
                          No lab results found.
                        </td>
                      </tr>
                    ) : (
                      paginated.map((lr) => {
                        const patient = patientsMap[lr.patient_id];
                        const result = lr.unit
                          ? `${lr.result_value} ${lr.unit}`
                          : lr.result_value;
                        return (
                          <tr key={lr._id}>
                            <td>
                              {patient ? (
                                <Link
                                  to={`/admin/patients/${lr.patient_id}`}
                                  className="btn btn-link p-0 fw-semibold text-start"
                                >
                                  {patient.name}
                                </Link>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-link p-0 text-start"
                                onClick={() => {
                                  setModalItem(lr);
                                  setModalShow(true);
                                }}
                              >
                                {lr.test_name}
                              </button>
                            </td>
                            <td>{result}</td>
                            <td>{lr.reference_range || "—"}</td>
                            <td>
                              <StatusBadge status={lr.status} />
                            </td>
                            <td>{formatDate(lr.resulted_at)}</td>
                            <td className="text-end" style={{ width: "48px" }}>
                              <ActionMenu
                                ariaLabel="Actions"
                                items={buildActions(lr)}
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

      <LabResultModal
        show={modalShow}
        onClose={() => setModalShow(false)}
        onSaved={(saved) => {
          setModalShow(false);
          setLabResults((prev) => {
            const idx = prev.findIndex((x) => x._id === saved._id);
            return idx >= 0
              ? prev.map((x) => (x._id === saved._id ? saved : x))
              : [saved, ...prev];
          });
        }}
        visitId={null}
        patientId={modalItem?.patient_id ?? ""}
        locationId={modalItem?.location_id ?? ""}
        item={modalItem}
      />
    </div>
  );
};

export default LabResultsPage;

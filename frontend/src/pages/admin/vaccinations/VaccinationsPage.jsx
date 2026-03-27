import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import * as vaccinationsApi from "../../../api/vaccinations.js";
import * as patientsApi from "../../../api/patients.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

// ─── helpers ──────────────────────────────────────────────────────────────────

const getToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const getIn30 = () => {
  const d = getToday();
  d.setDate(d.getDate() + 30);
  return d;
};

const getDueDateStatus = (dueDate) => {
  if (!dueDate) return null;
  const d = new Date(dueDate);
  if (d < getToday()) return "overdue";
  if (d <= getIn30()) return "due-soon";
  return "current";
};

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString() : "—";

// ─── main page ────────────────────────────────────────────────────────────────

const VaccinationsPage = () => {
  const navigate = useNavigate();
  const [vaccinations, setVaccinations] = useState([]);
  const [patientsMap, setPatientsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [actioning, setActioning] = useState(false);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [vaccRes, patientsRes] = await Promise.all([
          vaccinationsApi.getAll(),
          patientsApi.getAll(),
        ]);
        if (cancelled) return;
        const map = {};
        (patientsRes.data ?? []).forEach((p) => {
          map[p._id] = p;
        });
        setPatientsMap(map);
        setVaccinations(vaccRes.data ?? []);
      } catch {
        if (!cancelled) setError("Failed to load vaccinations.");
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
    return vaccinations.filter((v) => {
      const patient = patientsMap[v.patient_id];
      if (q) {
        const patName = (patient?.name ?? "").toLowerCase();
        const vacName = (v.vaccine_name ?? "").toLowerCase();
        const lot = (v.lot_number ?? "").toLowerCase();
        if (!patName.includes(q) && !vacName.includes(q) && !lot.includes(q))
          return false;
      }
      if (statusFilter !== "all") {
        const status = getDueDateStatus(v.due_date);
        if (statusFilter === "overdue" && status !== "overdue") return false;
        if (statusFilter === "due-soon" && status !== "due-soon") return false;
        if (
          statusFilter === "current" &&
          status !== "current" &&
          status !== null
        )
          return false;
      }
      return true;
    });
  }, [vaccinations, patientsMap, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // ── actions ────────────────────────────────────────────────────────────────

  const handleDelete = (v) => {
    const patient = patientsMap[v.patient_id];
    setConfirm({
      title: "Delete Vaccination Record",
      message: `Permanently delete the "${v.vaccine_name}" record for ${patient?.name ?? "this patient"}? This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          await vaccinationsApi.remove(v._id);
          setVaccinations((prev) => prev.filter((x) => x._id !== v._id));
          toast.success("Vaccination record deleted.");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to delete vaccination.",
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  const renderDueDate = (v) => {
    if (!v.due_date) return "—";
    const status = getDueDateStatus(v.due_date);
    const dateStr = new Date(v.due_date).toLocaleDateString();
    if (status === "overdue")
      return (
        <span className="text-danger fw-semibold">
          {dateStr}{" "}
          <span className="badge bg-danger ms-1">Overdue</span>
        </span>
      );
    if (status === "due-soon")
      return (
        <span className="text-warning-emphasis fw-semibold">
          {dateStr}{" "}
          <span className="badge bg-warning text-dark ms-1">Due Soon</span>
        </span>
      );
    return <span>{dateStr}</span>;
  };

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Vaccinations</h1>
        <Link to="/admin/vaccinations/new" className="btn btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Record Vaccination
        </Link>
      </div>

      {/* ── filters ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-sm-6 col-md-5">
              <label htmlFor="vax-search" className="form-label">
                Search
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="vax-search"
                  type="search"
                  className="form-control"
                  placeholder="Patient, vaccine, or lot number…"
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
                Due Date Status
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
                <option value="overdue">Overdue</option>
                <option value="due-soon">Due Soon (30 days)</option>
                <option value="current">Current / No Due Date</option>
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
                  aria-label="Vaccinations"
                >
                  <thead>
                    <tr>
                      <th scope="col">Patient</th>
                      <th scope="col">Vaccine</th>
                      <th scope="col">Administered</th>
                      <th scope="col">Due Date</th>
                      <th scope="col">Lot #</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4">
                          No vaccinations found.
                        </td>
                      </tr>
                    ) : (
                      paginated.map((v) => {
                        const patient = patientsMap[v.patient_id];
                        return (
                          <tr key={v._id}>
                            <td>
                              {patient ? (
                                <Link
                                  to={`/admin/patients/${v.patient_id}`}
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
                                to={`/admin/vaccinations/${v._id}`}
                                className="btn btn-link p-0 text-start"
                              >
                                {v.vaccine_name}
                              </Link>
                            </td>
                            <td>{formatDate(v.administered_at)}</td>
                            <td>{renderDueDate(v)}</td>
                            <td>{v.lot_number ?? "—"}</td>
                            <td
                              className="text-end"
                              style={{ width: "48px" }}
                            >
                              <ActionMenu
                                ariaLabel="Actions"
                                disabled={actioning}
                                items={[
                                  {
                                    label: "Edit",
                                    onClick: () =>
                                      navigate(
                                        `/admin/vaccinations/${v._id}`,
                                      ),
                                  },
                                  {
                                    label: "Delete",
                                    onClick: () => handleDelete(v),
                                    variant: "danger",
                                  },
                                ]}
                              />
                            </td>
                          </tr>
                        );
                      })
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
          variant={confirm.variant}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
};

export default VaccinationsPage;

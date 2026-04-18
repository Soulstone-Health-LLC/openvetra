import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as prescriptionsApi from "../../../api/prescriptions.js";
import * as patientsApi from "../../../api/patients.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import PrescriptionModal from "../../../components/visits/PrescriptionModal.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

const STATUS_META = {
  active: { label: "Active", cls: "bg-success" },
  completed: { label: "Completed", cls: "bg-secondary" },
  discontinued: { label: "Discontinued", cls: "bg-warning text-dark" },
  "in error": { label: "In Error", cls: "bg-danger" },
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "—");

const StatusBadge = ({ status }) => {
  const meta = STATUS_META[status] ?? { label: status, cls: "bg-secondary" };
  return <span className={`badge ${meta.cls}`}>{meta.label}</span>;
};

// ─── main page ────────────────────────────────────────────────────────────────

const PrescriptionsPage = () => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [patientsMap, setPatientsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [page, setPage] = useState(1);
  const [actioning, setActioning] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [modalShow, setModalShow] = useState(false);
  const [modalItem, setModalItem] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [rxRes, patientsRes] = await Promise.all([
          prescriptionsApi.getAll(),
          patientsApi.getAll(),
        ]);
        if (cancelled) return;
        const map = {};
        (patientsRes.data ?? []).forEach((p) => {
          map[p._id] = p;
        });
        setPatientsMap(map);
        setPrescriptions(rxRes.data ?? []);
      } catch {
        if (!cancelled) setError("Failed to load prescriptions.");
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
    return prescriptions.filter((rx) => {
      if (statusFilter !== "all" && rx.status !== statusFilter) return false;
      if (q) {
        const patient = patientsMap[rx.patient_id];
        const patName = (patient?.name ?? "").toLowerCase();
        const medName = (rx.medication_name ?? "").toLowerCase();
        if (!patName.includes(q) && !medName.includes(q)) return false;
      }
      return true;
    });
  }, [prescriptions, patientsMap, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // ── status change ──────────────────────────────────────────────────────────

  const handleStatusChange = (rx, newStatus, label) => {
    setConfirm({
      title: `${label} Prescription`,
      message: `Mark "${rx.medication_name}" as ${newStatus}? This cannot be undone.`,
      confirmLabel: label,
      variant: newStatus === "discontinued" ? "danger" : "primary",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          const res = await prescriptionsApi.updateStatus(rx._id, newStatus);
          setPrescriptions((prev) =>
            prev.map((x) => (x._id === rx._id ? res.data : x)),
          );
          toast.success(`Prescription marked as ${newStatus}.`);
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to update prescription.",
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  const buildActions = (rx) => {
    const items = [
      {
        label: "Edit",
        onClick: () => {
          setModalItem(rx);
          setModalShow(true);
        },
      },
    ];
    if (rx.status === "active") {
      items.push({
        label: "Mark Complete",
        onClick: () => handleStatusChange(rx, "completed", "Complete"),
      });
      items.push({
        label: "Discontinue",
        onClick: () => handleStatusChange(rx, "discontinued", "Discontinue"),
        variant: "danger",
      });
    }
    return items;
  };

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Prescriptions</h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setModalItem(null);
            setModalShow(true);
          }}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          New Prescription
        </button>
      </div>

      {/* ── filters ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-sm-6 col-md-5">
              <label htmlFor="rx-search" className="form-label">
                Search
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="rx-search"
                  type="search"
                  className="form-control"
                  placeholder="Patient or medication name…"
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
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="discontinued">Discontinued</option>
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
                  aria-label="Prescriptions"
                >
                  <thead>
                    <tr>
                      <th scope="col">Patient</th>
                      <th scope="col">Medication</th>
                      <th scope="col">Dosage / Frequency</th>
                      <th scope="col">Route</th>
                      <th scope="col">Status</th>
                      <th scope="col">Start</th>
                      <th scope="col">End</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-4">
                          No prescriptions found.
                        </td>
                      </tr>
                    ) : (
                      paginated.map((rx) => {
                        const patient = patientsMap[rx.patient_id];
                        return (
                          <tr key={rx._id}>
                            <td>
                              {patient ? (
                                <Link
                                  to={`/admin/patients/${rx.patient_id}`}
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
                                  setModalItem(rx);
                                  setModalShow(true);
                                }}
                              >
                                {rx.medication_name}
                              </button>
                            </td>
                            <td>
                              <div>{rx.dosage}</div>
                              <div className="text-muted small">
                                {rx.frequency}
                              </div>
                            </td>
                            <td>{capitalize(rx.route)}</td>
                            <td>
                              <StatusBadge status={rx.status} />
                            </td>
                            <td>{formatDate(rx.start_date)}</td>
                            <td>{formatDate(rx.end_date)}</td>
                            <td className="text-end" style={{ width: "48px" }}>
                              <ActionMenu
                                ariaLabel="Actions"
                                disabled={actioning}
                                items={buildActions(rx)}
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

      <PrescriptionModal
        show={modalShow}
        onClose={() => setModalShow(false)}
        onSaved={(saved) => {
          setModalShow(false);
          setPrescriptions((prev) => {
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

export default PrescriptionsPage;

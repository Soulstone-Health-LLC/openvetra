import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as vaccinationsApi from "../../../api/vaccinations.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import VaccinationModal from "../../../components/visits/VaccinationModal.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const formatDateISO = (d) => (d ? new Date(d).toISOString().split("T")[0] : "");

// ─── CSV export ───────────────────────────────────────────────────────────────

const CSV_HEADERS = [
  "Patient Name",
  "Vaccine",
  "Due Date",
  "Client Name",
  "Client Phone",
  "Client Email",
];

const escapeCsv = (val) => {
  const s = val == null ? "" : String(val);
  return s.includes(",") || s.includes('"') || s.includes("\n")
    ? `"${s.replace(/"/g, '""')}"`
    : s;
};

const exportToCsv = (rows, filename) => {
  const lines = [
    CSV_HEADERS.join(","),
    ...rows.map((v) =>
      [
        v.patient?.name ?? "",
        v.vaccine_name ?? "",
        formatDateISO(v.due_date),
        v.client
          ? `${v.client.first_name ?? ""} ${v.client.last_name ?? ""}`.trim()
          : "",
        v.client?.phone ?? "",
        v.client?.email ?? "",
      ]
        .map(escapeCsv)
        .join(","),
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

// ─── sub-components ───────────────────────────────────────────────────────────

const VaccinationTable = ({
  rows,
  emptyMsg,
  actioning,
  onEdit,
  onDelete,
  onHide,
}) => (
  <div className="table-responsive">
    <table className="table table-hover mb-0" aria-label="Vaccination records">
      <thead>
        <tr>
          <th scope="col">Patient</th>
          <th scope="col">Vaccine</th>
          <th scope="col">Due Date</th>
          <th scope="col" />
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={4} className="text-center py-3 text-muted">
              {emptyMsg}
            </td>
          </tr>
        ) : (
          rows.map((v) => (
            <tr key={v._id}>
              <td>
                {v.patient ? (
                  <Link
                    to={`/admin/patients/${v.patient_id}`}
                    className="btn btn-link p-0 fw-semibold text-start"
                  >
                    {v.patient.name}
                  </Link>
                ) : (
                  "—"
                )}
              </td>
              <td>
                <button
                  type="button"
                  className="btn btn-link p-0 text-start"
                  onClick={() => onEdit(v)}
                >
                  {v.vaccine_name}
                </button>
              </td>
              <td>{formatDate(v.due_date)}</td>
              <td className="text-end" style={{ width: "48px" }}>
                <ActionMenu
                  ariaLabel="Actions"
                  disabled={actioning}
                  items={[
                    { label: "Edit", onClick: () => onEdit(v) },
                    ...(onHide
                      ? [
                          {
                            label: "Hide from Overdue",
                            onClick: () => onHide(v),
                          },
                        ]
                      : []),
                    {
                      label: "Delete",
                      onClick: () => onDelete(v),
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
);

// ─── main page ────────────────────────────────────────────────────────────────

const EMPTY_DASHBOARD = {
  overdue: [],
  overdueTotalCount: 0,
  dueSoon: [],
  dueSoonTotalCount: 0,
};

const VaccinationsPage = () => {
  const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actioning, setActioning] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [overduePage, setOverduePage] = useState(1);
  const [dueSoonPage, setDueSoonPage] = useState(1);
  const [modalShow, setModalShow] = useState(false);
  const [modalItem, setModalItem] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await vaccinationsApi.getDashboard();
        if (!cancelled) setDashboard(res.data);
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

  // ── actions ────────────────────────────────────────────────────────────────

  const handleDelete = (v, bucketKey, countKey) => {
    setConfirm({
      title: "Delete Vaccination Record",
      message: `Permanently delete the "${v.vaccine_name}" record for ${v.patient?.name ?? "this patient"}? This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          await vaccinationsApi.remove(v._id);
          setDashboard((prev) => ({
            ...prev,
            [bucketKey]: prev[bucketKey].filter((x) => x._id !== v._id),
            [countKey]: prev[countKey] - 1,
          }));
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

  const handleHide = async (v) => {
    setActioning(true);
    try {
      await vaccinationsApi.update(v._id, { hidden_from_overdue: true });
      setDashboard((prev) => ({
        ...prev,
        overdue: prev.overdue.filter((x) => x._id !== v._id),
        overdueTotalCount: Math.max(0, prev.overdueTotalCount - 1),
      }));
      toast.success(`"${v.vaccine_name}" hidden from Overdue list.`);
    } catch (err) {
      toast.error(
        err?.response?.data?.message ?? "Failed to hide vaccination.",
      );
    } finally {
      setActioning(false);
    }
  };

  return (
    <div>
      {/* ── page header ───────────────────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Vaccinations</h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setModalItem(null);
            setModalShow(true);
          }}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Record Vaccination
        </button>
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

      {/* ── dashboard ─────────────────────────────────────────── */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading</span>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          {/* Overdue */}
          <div className="col-12">
            <div className="card">
              <div className="card-header d-flex align-items-center gap-2">
                <i
                  className="bi bi-exclamation-circle-fill"
                  aria-hidden="true"
                />
                <span className="fw-semibold">Overdue</span>
                <span className="badge bg-secondary ms-2">
                  {dashboard.overdueTotalCount}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary ms-auto"
                  onClick={() =>
                    exportToCsv(dashboard.overdue, "overdue-vaccinations.csv")
                  }
                  disabled={dashboard.overdue.length === 0}
                  title="Export to CSV"
                >
                  <i className="bi bi-download me-1" aria-hidden="true" />
                  Export CSV
                </button>
              </div>
              <div className="card-body p-0">
                <VaccinationTable
                  rows={dashboard.overdue.slice(
                    (overduePage - 1) * PAGE_SIZE,
                    overduePage * PAGE_SIZE,
                  )}
                  emptyMsg="No overdue vaccinations."
                  actioning={actioning}
                  onEdit={(v) => {
                    setModalItem(v);
                    setModalShow(true);
                  }}
                  onDelete={(v) =>
                    handleDelete(v, "overdue", "overdueTotalCount")
                  }
                  onHide={handleHide}
                />
                <div className="px-3 py-2 border-top">
                  <Pagination
                    page={overduePage}
                    totalPages={Math.max(
                      1,
                      Math.ceil(dashboard.overdue.length / PAGE_SIZE),
                    )}
                    onPageChange={setOverduePage}
                    totalItems={dashboard.overdue.length}
                    perPage={PAGE_SIZE}
                  />
                </div>
                {dashboard.overdueTotalCount > dashboard.overdue.length && (
                  <div className="px-3 py-2 border-top text-muted small">
                    Showing {dashboard.overdue.length} of{" "}
                    {dashboard.overdueTotalCount} overdue records.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Due Soon */}
          <div className="col-12">
            <div className="card">
              <div className="card-header d-flex align-items-center gap-2">
                <i className="bi bi-clock-fill" aria-hidden="true" />
                <span className="fw-semibold">Due Soon (Next 30 Days)</span>
                <span className="badge bg-secondary ms-2">
                  {dashboard.dueSoonTotalCount}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary ms-auto"
                  onClick={() =>
                    exportToCsv(dashboard.dueSoon, "due-soon-vaccinations.csv")
                  }
                  disabled={dashboard.dueSoon.length === 0}
                  title="Export to CSV"
                >
                  <i className="bi bi-download me-1" aria-hidden="true" />
                  Export CSV
                </button>
              </div>
              <div className="card-body p-0">
                <VaccinationTable
                  rows={dashboard.dueSoon.slice(
                    (dueSoonPage - 1) * PAGE_SIZE,
                    dueSoonPage * PAGE_SIZE,
                  )}
                  emptyMsg="No vaccinations due in the next 30 days."
                  actioning={actioning}
                  onEdit={(v) => {
                    setModalItem(v);
                    setModalShow(true);
                  }}
                  onDelete={(v) =>
                    handleDelete(v, "dueSoon", "dueSoonTotalCount")
                  }
                />
                <div className="px-3 py-2 border-top">
                  <Pagination
                    page={dueSoonPage}
                    totalPages={Math.max(
                      1,
                      Math.ceil(dashboard.dueSoon.length / PAGE_SIZE),
                    )}
                    onPageChange={setDueSoonPage}
                    totalItems={dashboard.dueSoon.length}
                    perPage={PAGE_SIZE}
                  />
                </div>
                {dashboard.dueSoonTotalCount > dashboard.dueSoon.length && (
                  <div className="px-3 py-2 border-top text-muted small">
                    Showing {dashboard.dueSoon.length} of{" "}
                    {dashboard.dueSoonTotalCount} due-soon records.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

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

      <VaccinationModal
        show={modalShow}
        onClose={() => setModalShow(false)}
        onSaved={(saved) => {
          setModalShow(false);
          // Re-fetch the dashboard so overdue/due-soon buckets stay accurate
          setLoading(true);
          vaccinationsApi
            .getDashboard()
            .then((res) => setDashboard(res.data))
            .catch(() => {})
            .finally(() => setLoading(false));
        }}
        visitId={null}
        patientId={modalItem?.patient_id ?? ""}
        locationId={modalItem?.location_id ?? ""}
        item={modalItem}
      />
    </div>
  );
};

export default VaccinationsPage;

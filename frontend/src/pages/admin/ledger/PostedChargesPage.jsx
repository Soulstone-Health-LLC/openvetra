import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as chargesApi from "../../../api/charges.js";
import * as serviceItemsApi from "../../../api/serviceItems.js";
import * as vaccinationsApi from "../../../api/vaccinations.js";
import * as prescriptionsApi from "../../../api/prescriptions.js";
import * as labResultsApi from "../../../api/labResults.js";
import * as allocationsApi from "../../../api/allocations.js";
import LoadingSpinner from "../../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../../components/common/ErrorAlert.jsx";
import DateInput from "../../../components/common/DateInput.jsx";
import PatientSearchInput from "../../../components/common/PatientSearchInput.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import LedgerSummaryCards from "../../../components/common/LedgerSummaryCards.jsx";
import CorrectChargeModal from "../../../components/common/CorrectChargeModal.jsx";
import AllocateModal from "../../../components/common/AllocateModal.jsx";

const PAGE_SIZE = 25;

const fmt$ = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n);

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const SOURCE_TYPE_LABELS = {
  service_item: "Service",
  vaccination: "Vaccination",
  prescription: "Prescription",
  lab_result: "Lab",
};

// ─── PostedChargesPage ────────────────────────────────────────────────────────

const PostedChargesPage = () => {
  const [charges, setCharges] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [patientFilter, setPatientFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [actioning, setActioning] = useState(null);
  const [correctCharge, setCorrectCharge] = useState(null);
  const [allocateCharge, setAllocateCharge] = useState(null);
  const [deleteCharge, setDeleteCharge] = useState(null);
  const [confirmAutoAllocate, setConfirmAutoAllocate] = useState(false);
  const [autoAllocating, setAutoAllocating] = useState(false);
  const [cardsKey, setCardsKey] = useState(0);

  const bumpCards = () => setCardsKey((k) => k + 1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await chargesApi.getCharges({
        status: "posted",
        page,
        limit: PAGE_SIZE,
        ...(patientFilter ? { patient_name: patientFilter } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
      });
      setCharges(res.data.data);
      setTotal(res.data.total);
      setPages(res.data.pages);
    } catch {
      setError("Failed to load charges.");
    } finally {
      setLoading(false);
    }
  }, [page, patientFilter, dateFrom, dateTo]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAutoAllocate = async () => {
    setAutoAllocating(true);
    try {
      const res = await allocationsApi.autoAllocate({
        ...(patientFilter ? { patient_name: patientFilter } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
      });
      const { allocations_created, amount_applied } = res.data;
      if (allocations_created === 0) {
        toast.info(
          "No allocations to apply — all matching charges are fully paid or no payments are available.",
        );
      } else {
        toast.success(
          `Applied ${fmt$(amount_applied)} across ${allocations_created} allocation${
            allocations_created !== 1 ? "s" : ""
          }.`,
        );
        load();
        bumpCards();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Auto-allocate failed.");
    } finally {
      setAutoAllocating(false);
    }
  };

  const handleUnpost = async (charge) => {
    const fns = {
      service_item: serviceItemsApi.unpost,
      vaccination: vaccinationsApi.unpost,
      prescription: prescriptionsApi.unpost,
      lab_result: labResultsApi.unpost,
    };
    const fn = fns[charge.source_type];
    if (!fn) return;
    setActioning(charge._id);
    try {
      await fn(charge.source_id);
      load();
      bumpCards();
      toast.success("Charge unposted successfully.");
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to unpost charge.");
    } finally {
      setActioning(null);
    }
  };

  const handleDeleteSource = async (charge) => {
    const fns = {
      service_item: serviceItemsApi.remove,
      vaccination: vaccinationsApi.remove,
      prescription: prescriptionsApi.remove,
      lab_result: labResultsApi.remove,
    };
    const fn = fns[charge.source_type];
    if (!fn) return;
    setActioning(charge._id);
    try {
      await fn(charge.source_id);
      load();
      bumpCards();
      toast.success(
        `${SOURCE_TYPE_LABELS[charge.source_type] ?? "Record"} deleted.`,
      );
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to delete record.");
    } finally {
      setActioning(null);
    }
  };

  return (
    <div>
      <div className="d-flex align-items-center gap-3 mb-4">
        <h1 className="h3 mb-0">Posted Charges</h1>
      </div>

      <LedgerSummaryCards refreshKey={cardsKey} />

      <div className="card">
        <div className="card-body">
          {/* Filters */}
          <div className="row g-3 mb-3 px-1">
            <div className="col-md-4">
              <PatientSearchInput
                id="charges-patient"
                onSearch={(v) => {
                  setPatientFilter(v);
                  setPage(1);
                }}
              />
            </div>
            <div className="col-md-3">
              <DateInput
                id="charges-from"
                name="charges-from"
                label="From"
                value={dateFrom}
                onChange={(v) => {
                  setDateFrom(v);
                  setPage(1);
                }}
              />
            </div>
            <div className="col-md-3">
              <DateInput
                id="charges-to"
                name="charges-to"
                label="To"
                value={dateTo}
                onChange={(v) => {
                  setDateTo(v);
                  setPage(1);
                }}
              />
            </div>
            <div className="col-md-2 d-flex align-items-end">
              <button
                className="btn btn-success w-100"
                disabled={autoAllocating || loading}
                onClick={() => setConfirmAutoAllocate(true)}
              >
                {autoAllocating ? (
                  <span
                    className="spinner-border spinner-border-sm me-1"
                    role="status"
                    aria-hidden="true"
                  />
                ) : null}
                Auto Allocate
              </button>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : error ? (
            <ErrorAlert error={error} />
          ) : charges.length === 0 ? (
            <div className="text-center text-muted py-5">
              No charges match your filters.
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table
                  className="table table-hover mb-0"
                  aria-label="Posted charges"
                >
                  <thead>
                    <tr>
                      <th scope="col">Patient</th>
                      <th scope="col">Date</th>
                      <th scope="col">Description</th>
                      <th scope="col">Source</th>
                      <th scope="col">Visit</th>
                      <th scope="col" className="text-end">
                        Amount
                      </th>
                      <th scope="col" className="text-end">
                        Remaining
                      </th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {charges.map((c) => (
                      <tr key={c._id}>
                        <td>
                          <Link
                            to={`/admin/patients/${c.patient_id?._id ?? c.patient_id}`}
                            className="btn btn-link p-0 text-start"
                          >
                            {c.patient_id?.name ?? "—"}
                          </Link>
                        </td>
                        <td>{fmtDate(c.posted_at)}</td>
                        <td>{c.description}</td>
                        <td>
                          {SOURCE_TYPE_LABELS[c.source_type] ?? c.source_type}
                        </td>
                        <td>
                          {c.visit_id ? (
                            <Link
                              to={`/admin/visits/${c.visit_id}`}
                              className="btn btn-link p-0"
                            >
                              View Visit
                            </Link>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="text-end">{fmt$(c.total_amount)}</td>
                        <td className="text-end">
                          <span
                            className={
                              c.remaining_balance > 0
                                ? "text-danger fw-semibold"
                                : "text-success"
                            }
                          >
                            {fmt$(c.remaining_balance)}
                          </span>
                        </td>
                        <td className="text-end">
                          <div className="d-flex gap-1 justify-content-end flex-wrap">
                            {c.total_amount - c.remaining_balance < 0.01 && (
                              <button
                                className="btn btn-sm btn-outline-secondary"
                                title="Unpost charge"
                                onClick={() => handleUnpost(c)}
                                disabled={actioning === c._id}
                              >
                                {actioning === c._id ? (
                                  <span
                                    className="spinner-border spinner-border-sm"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <i
                                    className="bi bi-arrow-counterclockwise"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            )}
                            {c.total_amount - c.remaining_balance < 0.01 && (
                              <button
                                className="btn btn-sm btn-outline-primary"
                                title="Correct charge"
                                onClick={() => setCorrectCharge(c)}
                                disabled={actioning === c._id}
                              >
                                <i
                                  className="bi bi-pencil"
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                            {c.total_amount - c.remaining_balance < 0.01 && (
                              <button
                                className="btn btn-sm btn-outline-danger"
                                title="Delete source record"
                                onClick={() => setDeleteCharge(c)}
                                disabled={actioning === c._id}
                              >
                                <i className="bi bi-trash" aria-hidden="true" />
                              </button>
                            )}
                            {c.remaining_balance > 0 && (
                              <button
                                className="btn btn-sm btn-outline-success"
                                onClick={() => setAllocateCharge(c)}
                                disabled={actioning === c._id}
                              >
                                Allocate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-3 py-2 border-top">
                <Pagination
                  page={page}
                  totalPages={pages}
                  onPageChange={setPage}
                  totalItems={total}
                  perPage={PAGE_SIZE}
                />
              </div>
            </>
          )}
        </div>
      </div>

      <CorrectChargeModal
        show={correctCharge != null}
        charge={correctCharge}
        onClose={() => setCorrectCharge(null)}
        onSaved={(updated) => {
          setCorrectCharge(null);
          setCharges((prev) =>
            prev.map((c) => (c._id === updated._id ? updated : c)),
          );
          bumpCards();
        }}
      />
      <AllocateModal
        show={allocateCharge != null}
        charge={allocateCharge}
        onClose={() => setAllocateCharge(null)}
        onSuccess={() => {
          setAllocateCharge(null);
          load();
          bumpCards();
        }}
      />
      <ConfirmModal
        show={deleteCharge != null}
        title="Delete Record"
        message={`Delete this ${
          SOURCE_TYPE_LABELS[deleteCharge?.source_type]?.toLowerCase() ??
          "record"
        } and void its charge? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          handleDeleteSource(deleteCharge);
          setDeleteCharge(null);
        }}
        onCancel={() => setDeleteCharge(null)}
      />
      <ConfirmModal
        show={confirmAutoAllocate}
        title="Auto Allocate Payments"
        message={`Automatically apply available payments to all matching posted charges using first-in, first-out order (oldest charge first, oldest payment first).${
          patientFilter || dateFrom || dateTo
            ? " Only charges matching your current filters will be affected."
            : ""
        } This cannot be undone.`}
        confirmLabel="Auto Allocate"
        variant="success"
        onConfirm={() => {
          setConfirmAutoAllocate(false);
          handleAutoAllocate();
        }}
        onCancel={() => setConfirmAutoAllocate(false)}
      />
    </div>
  );
};

export default PostedChargesPage;

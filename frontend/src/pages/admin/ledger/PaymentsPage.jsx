import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as paymentsApi from "../../../api/payments.js";
import * as allocationsApi from "../../../api/allocations.js";
import LoadingSpinner from "../../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../../components/common/ErrorAlert.jsx";
import DateInput from "../../../components/common/DateInput.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import LedgerSummaryCards from "../../../components/common/LedgerSummaryCards.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import RecordPaymentModal from "../../../components/payments/RecordPaymentModal.jsx";
import EditPaymentModal from "../../../components/payments/EditPaymentModal.jsx";
import AppliedAllocationsModal from "../../../components/payments/AppliedAllocationsModal.jsx";

const PAGE_SIZE = 25;

const fmt$ = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n);

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const METHOD_LABELS = {
  cash: "Cash",
  check: "Check",
  "credit card": "Credit Card",
  "debit card": "Debit Card",
  other: "Other",
};

const PaymentsPage = () => {
  const [payments, setPayments] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [clientInput, setClientInput] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [cardsKey, setCardsKey] = useState(0);
  const [hideFullyAllocated, setHideFullyAllocated] = useState(true);

  // Per-row action spinner
  const [actioning, setActioning] = useState(null);

  // Modals
  const [viewAllocations, setViewAllocations] = useState(null);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [editPayment, setEditPayment] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmAutoAllocate, setConfirmAutoAllocate] = useState(false);
  const [autoAllocating, setAutoAllocating] = useState(false);

  const bumpCards = () => setCardsKey((k) => k + 1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await paymentsApi.getUnallocated({
        page,
        limit: PAGE_SIZE,
        ...(clientFilter ? { client_name: clientFilter } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
        ...(hideFullyAllocated ? { hide_fully_allocated: true } : {}),
      });
      setPayments(res.data.data);
      setTotal(res.data.total);
      setPages(res.data.pages);
    } catch {
      setError("Failed to load payments.");
    } finally {
      setLoading(false);
    }
  }, [page, clientFilter, dateFrom, dateTo, hideFullyAllocated]);

  const applyClientFilter = () => {
    setPage(1);
    setClientFilter(clientInput);
  };

  useEffect(() => {
    load();
  }, [load]);

  // ── Delete payment ────────────────────────────────────────────────────────
  const handleDeletePayment = async (payment) => {
    setActioning(payment._id);
    try {
      await paymentsApi.remove(payment._id);
      toast.success("Payment deleted.");
      load();
      bumpCards();
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to delete payment.");
    } finally {
      setActioning(null);
    }
  };

  // ── Per-row auto-apply (this payment → oldest charges) ───────────────────
  const handleAutoApply = async (payment) => {
    setActioning(payment._id);
    try {
      const res = await allocationsApi.autoAllocateByPayment({
        payment_id: payment._id,
      });
      const { allocations_created, amount_applied } = res.data;
      if (allocations_created === 0) {
        toast.info(
          "No outstanding charges found for this client to apply this payment against.",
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
      toast.error(
        err?.response?.data?.message ?? "Auto-apply failed. Please try again.",
      );
    } finally {
      setActioning(null);
    }
  };

  // ── Page-level auto-allocate (all visible payments → charges) ────────────
  const handleAutoAllocate = async () => {
    setAutoAllocating(true);
    try {
      const res = await allocationsApi.autoAllocateByPayment({
        ...(clientFilter ? { client_name: clientFilter } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
      });
      const { allocations_created, amount_applied } = res.data;
      if (allocations_created === 0) {
        toast.info(
          "No allocations to apply — all matching payments are fully applied or no outstanding charges exist.",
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
      toast.error(
        err?.response?.data?.message ??
          "Auto allocate failed. Please try again.",
      );
    } finally {
      setAutoAllocating(false);
    }
  };

  return (
    <div>
      <div className="d-flex align-items-center gap-3 mb-4">
        <h1 className="h3 mb-0">Payments</h1>
        <button
          className="btn btn-primary ms-auto"
          onClick={() => setShowRecordModal(true)}
        >
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Record Payment
        </button>
      </div>

      <LedgerSummaryCards refreshKey={cardsKey} />

      <div className="card">
        <div className="card-body p-0">
          <div className="row g-3 mb-0 p-3 align-items-end">
            <div className="col-md-4">
              <label className="form-label" htmlFor="payments-client">
                Client
              </label>
              <div className="input-group">
                <input
                  id="payments-client"
                  type="search"
                  className="form-control"
                  placeholder="Search by client name…"
                  value={clientInput}
                  onChange={(e) => setClientInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") applyClientFilter();
                  }}
                />
                <button
                  className="btn btn-outline-secondary"
                  type="button"
                  onClick={applyClientFilter}
                  aria-label="Search"
                >
                  <i className="bi bi-search" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="col-md-3">
              <DateInput
                id="payments-from"
                name="payments-from"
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
                id="payments-to"
                name="payments-to"
                label="To"
                value={dateTo}
                onChange={(v) => {
                  setDateTo(v);
                  setPage(1);
                }}
              />
            </div>
            <div className="col-md-2 d-flex align-items-end pb-1">
              <div className="form-check form-switch mb-0">
                <input
                  className="form-check-input"
                  type="checkbox"
                  role="switch"
                  id="payments-hide-allocated"
                  checked={hideFullyAllocated}
                  onChange={(e) => {
                    setHideFullyAllocated(e.target.checked);
                    setPage(1);
                  }}
                />
                <label
                  className="form-check-label"
                  htmlFor="payments-hide-allocated"
                >
                  Hide fully allocated
                </label>
              </div>
            </div>
          </div>
          <hr className="m-0" />
          {loading ? (
            <div className="p-4">
              <LoadingSpinner />
            </div>
          ) : error ? (
            <div className="p-4">
              <ErrorAlert error={error} />
            </div>
          ) : payments.length === 0 ? (
            <div className="text-center text-muted py-5">
              <i
                className="bi bi-cash-stack fs-2 d-block mb-2"
                aria-hidden="true"
              />
              No recorded payments found.
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="table table-hover mb-0" aria-label="Payments">
                  <thead>
                    <tr>
                      <th scope="col">Client</th>
                      <th scope="col">Payment Date</th>
                      <th scope="col">Method</th>
                      <th scope="col" className="text-end">
                        Payment Total
                      </th>
                      <th scope="col" className="text-end">
                        Allocated
                      </th>
                      <th scope="col" className="text-end">
                        Remaining
                      </th>
                      <th scope="col" className="text-end">
                        <button
                          className="btn btn-sm btn-success"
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
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => {
                      const unallocated =
                        Math.abs(p.remaining - p.amount) < 0.01;
                      const isActioning = actioning === p._id;
                      return (
                        <tr key={p._id}>
                          <td>
                            {p.client ? (
                              <Link
                                to={`/admin/clients/${p.client_id}`}
                                className="btn btn-link p-0"
                                style={{ fontSize: "inherit" }}
                              >
                                {p.client.first_name} {p.client.last_name}
                              </Link>
                            ) : (
                              <span className="text-muted">
                                {String(p.client_id)}
                              </span>
                            )}
                          </td>
                          <td>{fmtDate(p.payment_date)}</td>
                          <td>
                            {METHOD_LABELS[p.payment_method] ??
                              p.payment_method}
                            {p.check_number && (
                              <span className="text-muted small">
                                {" "}
                                #{p.check_number}
                              </span>
                            )}
                            {p.card_last_four && (
                              <span className="text-muted small">
                                {" "}
                                ···{p.card_last_four}
                              </span>
                            )}
                          </td>
                          <td className="text-end">{fmt$(p.amount)}</td>
                          <td className="text-end">
                            {p.allocated > 0 ? (
                              <button
                                className="btn btn-link p-0"
                                style={{ fontSize: "inherit" }}
                                onClick={() => setViewAllocations(p)}
                                disabled={isActioning}
                                title="View applied allocations"
                              >
                                {fmt$(p.allocated)}
                              </button>
                            ) : (
                              <span className="text-muted">
                                {fmt$(p.allocated)}
                              </span>
                            )}
                          </td>
                          <td className="text-end">
                            <span
                              className={
                                p.remaining > 0
                                  ? "fw-semibold text-success"
                                  : "text-muted"
                              }
                            >
                              {fmt$(p.remaining)}
                            </span>
                          </td>
                          <td
                            className="text-end"
                            style={{ minWidth: "160px" }}
                          >
                            <div className="d-flex gap-1 justify-content-end flex-wrap">
                              {/* Edit — only when no allocations exist */}
                              {unallocated && (
                                <button
                                  className="btn btn-sm btn-outline-primary"
                                  title="Edit payment"
                                  onClick={() => setEditPayment(p)}
                                  disabled={isActioning}
                                >
                                  <i
                                    className="bi bi-pencil"
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                              {/* Delete — only when no allocations exist */}
                              {unallocated && (
                                <button
                                  className="btn btn-sm btn-outline-danger"
                                  title="Delete payment"
                                  onClick={() => setConfirmDelete(p)}
                                  disabled={isActioning}
                                >
                                  {isActioning ? (
                                    <span
                                      className="spinner-border spinner-border-sm"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <i
                                      className="bi bi-trash"
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              )}
                              {/* Auto Apply — applies this payment's remaining to outstanding charges */}
                              {p.remaining > 0 && (
                                <button
                                  className="btn btn-sm btn-outline-success"
                                  title="Auto-apply remaining balance to outstanding charges"
                                  onClick={() => handleAutoApply(p)}
                                  disabled={isActioning}
                                >
                                  {isActioning ? (
                                    <span
                                      className="spinner-border spinner-border-sm"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    "Auto Apply"
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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

      <RecordPaymentModal
        show={showRecordModal}
        onClose={() => setShowRecordModal(false)}
        onSaved={() => {
          setShowRecordModal(false);
          setPage(1);
          load();
          bumpCards();
        }}
      />

      <EditPaymentModal
        show={editPayment != null}
        payment={editPayment}
        onClose={() => setEditPayment(null)}
        onSaved={(updated) => {
          setEditPayment(null);
          // Edit is only permitted when no allocations exist, so after saving:
          // allocated = 0, remaining = new amount
          setPayments((prev) =>
            prev.map((p) =>
              p._id === updated._id
                ? { ...p, ...updated, allocated: 0, remaining: updated.amount }
                : p,
            ),
          );
          bumpCards();
        }}
      />

      <ConfirmModal
        show={confirmDelete != null}
        title="Delete Payment"
        message={`Delete the ${fmt$(confirmDelete?.amount)} payment from ${
          confirmDelete?.client
            ? `${confirmDelete.client.first_name} ${confirmDelete.client.last_name}`
            : "this client"
        } recorded on ${fmtDate(confirmDelete?.payment_date)}? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          const p = confirmDelete;
          setConfirmDelete(null);
          handleDeletePayment(p);
        }}
        onCancel={() => setConfirmDelete(null)}
      />

      <AppliedAllocationsModal
        show={viewAllocations != null}
        payment={viewAllocations}
        onClose={() => setViewAllocations(null)}
      />

      <ConfirmModal
        show={confirmAutoAllocate}
        title="Auto Allocate Payments"
        message={`Automatically apply available payment balances to all matching outstanding posted charges using first-in, first-out order (oldest payment first, oldest charge first).${
          clientFilter || dateFrom || dateTo
            ? " Only payments matching your current filters will be used."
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

export default PaymentsPage;

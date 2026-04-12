import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import * as paymentsApi from "../../../api/payments.js";
import LoadingSpinner from "../../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../../components/common/ErrorAlert.jsx";
import DateInput from "../../../components/common/DateInput.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import LedgerSummaryCards from "../../../components/common/LedgerSummaryCards.jsx";
import RecordPaymentModal from "../../../components/payments/RecordPaymentModal.jsx";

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

const UnallocatedPaymentsPage = () => {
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
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [cardsKey, setCardsKey] = useState(0);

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
      });
      setPayments(res.data.data);
      setTotal(res.data.total);
      setPages(res.data.pages);
    } catch {
      setError("Failed to load payments.");
    } finally {
      setLoading(false);
    }
  }, [page, clientFilter, dateFrom, dateTo]);

  const applyClientFilter = () => {
    setPage(1);
    setClientFilter(clientInput);
  };

  useEffect(() => {
    load();
  }, [load]);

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
          <div className="row g-3 mb-0 p-3">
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
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p._id}>
                        <td>
                          {p.client ? (
                            <Link
                              to={`/admin/clients/${p.client_id}`}
                              className="fw-semibold text-decoration-none"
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
                          {METHOD_LABELS[p.payment_method] ?? p.payment_method}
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
                        <td className="text-end text-muted">
                          {fmt$(p.allocated)}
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
                        <td className="text-end" style={{ width: "120px" }}>
                          <Link
                            to={`/admin/ledger/charges?client_id=${p.client_id}`}
                            className="btn btn-sm btn-outline-success"
                          >
                            Apply
                          </Link>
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
      <RecordPaymentModal
        show={showRecordModal}
        onClose={() => setShowRecordModal(false)}
        onSaved={() => {
          setShowRecordModal(false);
          setPage(1);
          load();
          setCardsKey((k) => k + 1);
        }}
      />
    </div>
  );
};

export default UnallocatedPaymentsPage;

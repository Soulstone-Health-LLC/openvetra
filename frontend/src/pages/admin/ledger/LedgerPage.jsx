import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import * as invoicesApi from "../../../api/invoices.js";
import LoadingSpinner from "../../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../../components/common/ErrorAlert.jsx";
import Pagination from "../../../components/common/Pagination.jsx";

const PAGE_SIZE = 25;

const fmt$ = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n);

// ─── LedgerCard ───────────────────────────────────────────────────────────────

const LedgerCard = ({
  title,
  primary,
  secondary,
  icon,
  variant = "primary",
  linkTo,
}) => (
  <div className="col-sm-6 col-xl-3">
    <div className={`card border-${variant} h-100`}>
      <div className="card-body">
        <div className="d-flex align-items-center gap-2 mb-2">
          <i
            className={`bi bi-${icon} fs-5 text-${variant}`}
            aria-hidden="true"
          />
          <h6 className="mb-0 text-muted small text-uppercase fw-semibold">
            {title}
          </h6>
        </div>
        <div className="fs-3 fw-bold">{primary}</div>
        <div className="text-muted small mt-1">{secondary}</div>
      </div>
      {linkTo && (
        <div className="card-footer bg-transparent border-0 pt-0 pb-3 px-3">
          <Link
            to={linkTo}
            className={`btn btn-sm btn-outline-${variant} w-100`}
          >
            Review <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  </div>
);

// ─── BalancesSection ──────────────────────────────────────────────────────────

const BalancesSection = () => {
  const [balances, setBalances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    invoicesApi
      .getBalances()
      .then((res) => {
        if (!cancelled) setBalances(res.data);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load outstanding balances.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorAlert error={error} />;

  const totalPages = Math.max(1, Math.ceil(balances.length / PAGE_SIZE));
  const pageBalances = balances.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return balances.length === 0 ? (
    <div className="text-center text-muted py-5">
      <i
        className="bi bi-check-circle fs-2 d-block mb-2 text-success"
        aria-hidden="true"
      />
      No outstanding balances.
    </div>
  ) : (
    <>
      <div className="table-responsive">
        <table
          className="table table-hover mb-0"
          aria-label="Outstanding balances"
        >
          <thead>
            <tr>
              <th scope="col">Client</th>
              <th scope="col" className="text-end">
                Total Charges
              </th>
              <th scope="col" className="text-end">
                Total Applied
              </th>
              <th scope="col" className="text-end">
                Balance Due
              </th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {pageBalances.map((b) => (
              <tr key={b.client_id}>
                <td>
                  {b.client ? (
                    <Link
                      to={`/admin/clients/${b.client_id}`}
                      className="fw-semibold text-decoration-none"
                    >
                      {b.client.first_name} {b.client.last_name}
                    </Link>
                  ) : (
                    <span className="text-muted">{String(b.client_id)}</span>
                  )}
                  {b.client?.email && (
                    <div className="text-muted small">{b.client.email}</div>
                  )}
                </td>
                <td className="text-end">{fmt$(b.total_charges)}</td>
                <td className="text-end">{fmt$(b.total_payments)}</td>
                <td className="text-end text-danger fw-semibold">
                  {fmt$(b.balance_due)}
                </td>
                <td className="text-end" style={{ width: "120px" }}>
                  <Link
                    to={`/admin/clients/${b.client_id}`}
                    className="btn btn-sm btn-outline-secondary"
                  >
                    Statement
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
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={balances.length}
          perPage={PAGE_SIZE}
        />
      </div>
    </>
  );
};

// ─── LedgerPage ───────────────────────────────────────────────────────────────

const EMPTY_SUMMARY = {
  unposted_count: null,
  unposted_sum: null,
  outstanding_charges_count: null,
  outstanding_charges_sum: null,
  unallocated_payments_count: null,
  unallocated_payments_sum: null,
  outstanding_balance: null,
  clients_with_balances_count: null,
};

const LedgerPage = () => {
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [summaryLoading, setSummaryLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    invoicesApi
      .getLedgerSummary()
      .then((res) => {
        if (!cancelled) setSummary(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSummaryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loading = summaryLoading;

  return (
    <div>
      <h1 className="h3 mb-4">Ledger</h1>

      {/* Summary cards */}
      <div className="row g-3 mb-4">
        <LedgerCard
          title="Unposted Charges"
          primary={loading ? "…" : fmt$(summary.unposted_sum)}
          secondary={
            loading ? "" : `${summary.unposted_count ?? 0} item(s) pending`
          }
          icon="clock"
          variant="warning"
          linkTo="/admin/ledger/unposted"
        />
        <LedgerCard
          title="Outstanding Charges"
          primary={loading ? "…" : fmt$(summary.outstanding_charges_sum)}
          secondary={
            loading
              ? ""
              : `${summary.outstanding_charges_count ?? 0} charge(s) with balance`
          }
          icon="receipt"
          variant="primary"
          linkTo="/admin/ledger/charges"
        />
        <LedgerCard
          title="Unallocated Payments"
          primary={loading ? "…" : fmt$(summary.unallocated_payments_sum)}
          secondary={
            loading
              ? ""
              : `${summary.unallocated_payments_count ?? 0} payment(s) not fully applied`
          }
          icon="cash-stack"
          variant="success"
          linkTo="/admin/ledger/payments/unallocated"
        />
        <LedgerCard
          title="Outstanding Balance"
          primary={loading ? "…" : fmt$(summary.outstanding_balance)}
          secondary={
            loading
              ? ""
              : `${summary.clients_with_balances_count ?? 0} client(s) with balance`
          }
          icon="exclamation-circle"
          variant="danger"
        />
      </div>

      {/* Outstanding balances table */}
      <div className="card" id="balances">
        <div className="card-header d-flex align-items-center gap-2">
          <i className="bi bi-currency-dollar text-danger" aria-hidden="true" />
          <span className="fw-semibold">Outstanding Balances</span>
        </div>
        <div className="card-body p-0">
          <BalancesSection />
        </div>
      </div>
    </div>
  );
};

export default LedgerPage;

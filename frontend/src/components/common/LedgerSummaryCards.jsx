import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import * as invoicesApi from "../../api/invoices.js";

const fmt$ = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n);

const LedgerCard = ({
  title,
  primary,
  secondary,
  icon,
  variant = "primary",
  linkTo,
  loading,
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
        <div className="fs-3 fw-bold">
          {loading ? (
            <div className="placeholder-glow">
              <span className="placeholder col-6" />
            </div>
          ) : (
            primary
          )}
        </div>
        <div className="text-muted small mt-1">
          {loading ? (
            <div className="placeholder-glow">
              <span className="placeholder col-8" />
            </div>
          ) : (
            secondary
          )}
        </div>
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

const LedgerSummaryCards = ({ refreshKey = 0, showLinks = true }) => {
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    invoicesApi
      .getLedgerSummary()
      .then((res) => {
        if (!cancelled) setSummary(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return (
    <div className="row g-3 mb-4">
      <LedgerCard
        title="Outstanding Balance"
        primary={fmt$(summary.outstanding_balance)}
        secondary={`${summary.clients_with_balances_count ?? 0} client(s) with balance`}
        icon="exclamation-circle"
        variant="primary"
        linkTo={showLinks ? "/admin/ledger#balances" : undefined}
        loading={loading}
      />
      <LedgerCard
        title="Unposted Charges"
        primary={fmt$(summary.unposted_sum)}
        secondary={`${summary.unposted_count ?? 0} item(s) pending`}
        icon="clock"
        variant="primary"
        linkTo={showLinks ? "/admin/ledger/unposted" : undefined}
        loading={loading}
      />
      <LedgerCard
        title="Outstanding Charges"
        primary={fmt$(summary.outstanding_charges_sum)}
        secondary={`${summary.outstanding_charges_count ?? 0} charge(s) with balance`}
        icon="receipt"
        variant="primary"
        linkTo={showLinks ? "/admin/ledger/charges" : undefined}
        loading={loading}
      />
      <LedgerCard
        title="Unallocated Payments"
        primary={fmt$(summary.unallocated_payments_sum)}
        secondary={`${summary.unallocated_payments_count ?? 0} payment(s) not fully applied`}
        icon="cash-stack"
        variant="primary"
        linkTo={showLinks ? "/admin/ledger/payments" : undefined}
        loading={loading}
      />
    </div>
  );
};

export default LedgerSummaryCards;

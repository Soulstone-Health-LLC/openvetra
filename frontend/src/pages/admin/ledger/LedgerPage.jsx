import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import * as invoicesApi from "../../../api/invoices.js";
import LoadingSpinner from "../../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../../components/common/ErrorAlert.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import LedgerSummaryCards from "../../../components/common/LedgerSummaryCards.jsx";

const PAGE_SIZE = 25;

const fmt$ = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n);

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
                      className="btn btn-link p-0 fw-semibold"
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
                    to={`/admin/ledger/statement/client/${b.client_id}`}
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

const LedgerPage = () => {
  return (
    <div>
      <h1 className="h3 mb-4">Ledger</h1>

      <LedgerSummaryCards />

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

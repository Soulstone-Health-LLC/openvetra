import { useState, useEffect, useCallback } from "react";
import * as portalApi from "../../api/portal.js";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import { usePagination } from "../../hooks/usePagination.js";

const TABS = [
  { key: "charges", label: "Charges", icon: "bi-receipt" },
  { key: "payments", label: "Payments", icon: "bi-cash-coin" },
];

const fmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" }) : "—";

const SummaryCard = ({ label, value, variant = "primary" }) => (
  <div className="col-12 col-sm-4">
    <div className={`card border-${variant} h-100`}>
      <div className="card-body text-center">
        <p className="text-muted small text-uppercase fw-semibold mb-1">
          {label}
        </p>
        <p className={`h4 mb-0 text-${variant} fw-bold`}>{fmt.format(value)}</p>
      </div>
    </div>
  </div>
);

const BillingPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("charges");

  const chargesPagination = usePagination(data?.charges ?? null);
  const paymentsPagination = usePagination(data?.payments ?? null);

  useEffect(() => {
    document.title = "Billing — OpenVetra";
  }, []);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getStatement({})
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.response?.status === 403) {
          setError(
            "Your account is not linked to a client record. Please contact the clinic.",
          );
        } else {
          setError("Failed to load billing information. Please try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return load();
  }, [load]);

  return (
    <div>
      <h1 className="h3 mb-4">Billing</h1>

      {/* Date filter */}
      {loading && <LoadingSpinner message="Loading billing information…" />}
      {error && <ErrorAlert error={error} />}

      {!loading && !error && data && (
        <>
          {/* Summary cards */}
          <div className="row g-3 mb-4" aria-label="Billing summary">
            <SummaryCard
              label="Total Charges"
              value={data.summary.total_charges}
              variant="primary"
            />
            <SummaryCard
              label="Total Payments"
              value={data.summary.total_payments}
              variant="success"
            />
            <SummaryCard
              label="Balance Due"
              value={data.summary.balance_due}
              variant={data.summary.balance_due > 0 ? "danger" : "success"}
            />
          </div>

          {/* Tabbed tables */}
          <div className="card">
            <div className="card-header p-0">
              <ul
                className="nav nav-underline nav-fill"
                role="tablist"
                aria-label="Billing sections"
              >
                {TABS.map((tab) => (
                  <li key={tab.key} className="nav-item" role="presentation">
                    <button
                      type="button"
                      role="tab"
                      className={`nav-link${activeTab === tab.key ? " active" : ""}`}
                      aria-selected={activeTab === tab.key}
                      aria-controls={`billing-panel-${tab.key}`}
                      id={`billing-tab-${tab.key}`}
                      onClick={() => setActiveTab(tab.key)}
                    >
                      <i className={`bi ${tab.icon} me-1`} aria-hidden="true" />
                      {tab.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card-body p-0">
              {/* Charges panel */}
              <div
                role="tabpanel"
                id="billing-panel-charges"
                aria-labelledby="billing-tab-charges"
                hidden={activeTab !== "charges"}
              >
                {data.charges.length === 0 ? (
                  <p className="text-muted p-3 mb-0">
                    No charges in this period.
                  </p>
                ) : (
                  <>
                    <div className="table-responsive">
                      <table className="table table-hover align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th scope="col">Date</th>
                            <th scope="col">Pet</th>
                            <th scope="col">Description</th>
                            <th scope="col" className="text-end">
                              Amount
                            </th>
                            <th scope="col" className="text-end">
                              Balance
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {chargesPagination.pageData.map((charge) => (
                            <tr key={charge._id}>
                              <td>{formatDate(charge.posted_at)}</td>
                              <td>{charge.patient_id?.name ?? "—"}</td>
                              <td>{charge.description}</td>
                              <td className="text-end">
                                {fmt.format(charge.total_amount ?? 0)}
                              </td>
                              <td className="text-end">
                                <span
                                  className={
                                    charge.remaining_balance > 0
                                      ? "text-danger fw-semibold"
                                      : "text-success"
                                  }
                                >
                                  {fmt.format(charge.remaining_balance ?? 0)}
                                  {charge.remaining_balance > 0 ? (
                                    <span className="visually-hidden">
                                      {" "}
                                      outstanding
                                    </span>
                                  ) : (
                                    <span className="visually-hidden">
                                      {" "}
                                      paid
                                    </span>
                                  )}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="p-3">
                      <Pagination
                        page={chargesPagination.page}
                        totalPages={chargesPagination.totalPages}
                        onPageChange={chargesPagination.setPage}
                        totalItems={chargesPagination.totalItems}
                        perPage={10}
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Payments panel */}
              <div
                role="tabpanel"
                id="billing-panel-payments"
                aria-labelledby="billing-tab-payments"
                hidden={activeTab !== "payments"}
              >
                {data.payments.length === 0 ? (
                  <p className="text-muted p-3 mb-0">
                    No payments in this period.
                  </p>
                ) : (
                  <>
                    <div className="table-responsive">
                      <table className="table table-hover align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th scope="col">Date</th>
                            <th scope="col">Method</th>
                            <th scope="col" className="text-end">
                              Amount
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {paymentsPagination.pageData.map((pmt) => (
                            <tr key={pmt._id}>
                              <td>{formatDate(pmt.payment_date)}</td>
                              <td className="text-capitalize">
                                {pmt.payment_method ?? "—"}
                              </td>
                              <td className="text-end">
                                {fmt.format(pmt.amount ?? 0)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="p-3">
                      <Pagination
                        page={paymentsPagination.page}
                        totalPages={paymentsPagination.totalPages}
                        onPageChange={paymentsPagination.setPage}
                        totalItems={paymentsPagination.totalItems}
                        perPage={10}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default BillingPage;

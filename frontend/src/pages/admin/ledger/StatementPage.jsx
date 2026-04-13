import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as invoicesApi from "../../../api/invoices.js";
import LoadingSpinner from "../../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../../components/common/ErrorAlert.jsx";
import DateInput from "../../../components/common/DateInput.jsx";

// ─── helpers ──────────────────────────────────────────────────────────────────

const fmt$ = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n);

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const SOURCE_LABELS = {
  service_item: "Service",
  vaccination: "Vaccination",
  prescription: "Prescription",
  lab_result: "Lab Result",
};

const PAYMENT_METHOD_LABELS = {
  cash: "Cash",
  check: "Check",
  "credit card": "Credit Card",
  "debit card": "Debit Card",
  other: "Other",
};

// ─── StatementPage ────────────────────────────────────────────────────────────

const StatementPage = () => {
  const { clientId, patientId } = useParams();
  const scope = clientId ? "client" : "patient";
  const entityId = clientId ?? patientId;

  // ── filter state ────
  const default30DaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const [dateFrom, setDateFrom] = useState(default30DaysAgo);
  const [dateTo, setDateTo] = useState("");
  const [applied, setApplied] = useState({
    dateFrom: default30DaysAgo,
    dateTo: "",
  });

  // ── data state ──────
  const [data, setData] = useState(null); // { client|patient, charges, payments, summary }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  // ── fetch ────────────────────────────────────────────────────────────────────

  const fetchStatement = useCallback(
    (filters) => {
      setLoading(true);
      setError(null);
      const params = {};
      if (filters.dateFrom) params.date_from = filters.dateFrom;
      if (filters.dateTo) params.date_to = filters.dateTo;

      const call =
        scope === "client"
          ? invoicesApi.getClientStatement(entityId, params)
          : invoicesApi.getPatientStatement(entityId, params);

      call
        .then((res) => setData(res.data))
        .catch(() => setError("Failed to load statement."))
        .finally(() => setLoading(false));
    },
    [scope, entityId],
  );

  useEffect(() => {
    fetchStatement(applied);
  }, [fetchStatement, applied]);

  // ── apply / clear ────────────────────────────────────────────────────────────

  const handleApply = (e) => {
    e.preventDefault();
    setApplied({ dateFrom, dateTo });
  };

  const handleClear = () => {
    setDateFrom("");
    setDateTo("");
    setApplied({ dateFrom: "", dateTo: "" });
  };

  // ── PDF download ─────────────────────────────────────────────────────────────

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      const params = {};
      if (applied.dateFrom) params.date_from = applied.dateFrom;
      if (applied.dateTo) params.date_to = applied.dateTo;

      const res =
        scope === "client"
          ? await invoicesApi.getClientStatementPDF(entityId, params)
          : await invoicesApi.getPatientStatementPDF(entityId, params);

      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        scope === "client"
          ? `statement-client-${entityId}.pdf`
          : `statement-patient-${entityId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to generate PDF.");
    } finally {
      setDownloading(false);
    }
  };

  // ── derived values ───────────────────────────────────────────────────────────

  const entityLabel = data?.client
    ? `${data.client.first_name} ${data.client.last_name}`
    : (data?.patient?.name ?? "—");

  const breadcrumbBack =
    scope === "client"
      ? `/admin/clients/${entityId}`
      : `/admin/patients/${entityId}`;

  const breadcrumbLabel = scope === "client" ? "Client" : "Patient";

  const hasFilters = !!(applied.dateFrom || applied.dateTo);

  // ── render ───────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* ── breadcrumb ──────────────────────────────────────── */}
      <nav aria-label="breadcrumb" className="mb-3">
        <ol className="breadcrumb mb-0">
          <li className="breadcrumb-item">
            <Link to="/admin/ledger" className="btn-link">
              Ledger
            </Link>
          </li>
          {data && (
            <li className="breadcrumb-item">
              <Link to={breadcrumbBack} className="btn-link">
                {entityLabel}
              </Link>
            </li>
          )}
          <li className="breadcrumb-item active" aria-current="page">
            Statement
          </li>
        </ol>
      </nav>

      {/* ── page header ─────────────────────────────────────── */}
      <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap mb-4">
        <div>
          <h1 className="h3 mb-0">
            {breadcrumbLabel} Statement
            {data && (
              <span className="text-muted fw-normal"> — {entityLabel}</span>
            )}
          </h1>
          {hasFilters && (
            <div className="small text-muted mt-1">
              <i className="bi bi-funnel-fill me-1" aria-hidden="true" />
              Filtered
              {applied.dateFrom &&
                ` from ${new Date(applied.dateFrom).toLocaleDateString()}`}
              {applied.dateTo &&
                ` to ${new Date(applied.dateTo).toLocaleDateString()}`}
            </div>
          )}
        </div>
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={handleDownloadPDF}
          disabled={downloading || loading || !!error}
        >
          {downloading ? (
            <>
              <span
                className="spinner-border spinner-border-sm me-2"
                role="status"
                aria-hidden="true"
              />
              Generating PDF…
            </>
          ) : (
            <>
              <i className="bi bi-file-earmark-pdf me-2" aria-hidden="true" />
              Download PDF
            </>
          )}
        </button>
      </div>

      {/* ── filter bar ──────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <form
            className="row g-3 align-items-end"
            onSubmit={handleApply}
            aria-label="Statement filters"
          >
            <div className="col-sm-5 col-md-4">
              <DateInput
                id="stmt-date-from"
                name="date_from"
                label="Date from"
                value={dateFrom}
                onChange={setDateFrom}
                max={dateTo || undefined}
              />
            </div>
            <div className="col-sm-5 col-md-4">
              <DateInput
                id="stmt-date-to"
                name="date_to"
                label="Date to"
                value={dateTo}
                onChange={setDateTo}
                min={dateFrom || undefined}
              />
            </div>
            <div className="col-sm-2 col-md-4 d-flex gap-2">
              <button type="submit" className="btn btn-primary">
                Apply
              </button>
              {hasFilters && (
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={handleClear}
                >
                  Clear
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* ── content ─────────────────────────────────────────── */}
      {loading ? (
        <LoadingSpinner />
      ) : error ? (
        <ErrorAlert error={error} />
      ) : (
        <>
          {/* ── charges ─────────────────────────────────────── */}
          <div className="card mb-4">
            <div className="card-header d-flex align-items-center gap-2">
              <i className="bi bi-receipt" aria-hidden="true" />
              <span className="fw-semibold">Charges</span>
              <span className="badge bg-secondary ms-auto">
                {data.charges.length}
              </span>
            </div>
            {data.charges.length === 0 ? (
              <div className="card-body text-center text-muted py-5">
                No posted charges
                {hasFilters ? " for the selected date range" : ""}.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover mb-0" aria-label="Charges">
                  <thead>
                    <tr>
                      <th scope="col">Description</th>
                      <th scope="col">Source</th>
                      <th scope="col">Patient</th>
                      <th scope="col">Date Posted</th>
                      <th scope="col">Visit</th>
                      <th scope="col" className="text-end">
                        Qty
                      </th>
                      <th scope="col" className="text-end">
                        Unit Price
                      </th>
                      <th scope="col" className="text-end">
                        Tax
                      </th>
                      <th scope="col" className="text-end">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.charges.map((c) => (
                      <tr key={c._id}>
                        <td className="fw-semibold">{c.description}</td>
                        <td>{SOURCE_LABELS[c.source_type] ?? c.source_type}</td>
                        <td>{c.patient_id?.name ?? "—"}</td>
                        <td className="text-nowrap">{fmtDate(c.posted_at)}</td>
                        <td>
                          {c.visit_id ? (
                            <Link
                              to={`/admin/visits/${c.visit_id._id ?? c.visit_id}`}
                              className="btn-link small"
                            >
                              {fmtDate(c.visit_id.visit_date)}
                            </Link>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="text-end">{c.quantity ?? 1}</td>
                        <td className="text-end">{fmt$(c.unit_price)}</td>
                        <td className="text-end">
                          {c.is_taxable ? (
                            fmt$(c.tax_amount)
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="text-end fw-semibold">
                          {fmt$(c.total_amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── payments ────────────────────────────────────── */}
          <div className="card mb-4">
            <div className="card-header d-flex align-items-center gap-2">
              <i className="bi bi-cash-stack" aria-hidden="true" />
              <span className="fw-semibold">Payments</span>
              <span className="badge bg-secondary ms-auto">
                {data.payments.length}
              </span>
            </div>
            {data.payments.length === 0 ? (
              <div className="card-body text-center text-muted py-5">
                No recorded payments
                {hasFilters ? " for the selected date range" : ""}.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover mb-0" aria-label="Payments">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Method</th>
                      <th scope="col">Reference</th>
                      <th scope="col">Notes</th>
                      <th scope="col" className="text-end">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p._id}>
                        <td className="text-nowrap">
                          {fmtDate(p.payment_date)}
                        </td>
                        <td>
                          {PAYMENT_METHOD_LABELS[p.payment_method] ??
                            p.payment_method}
                        </td>
                        <td className="text-muted small">
                          {p.check_number
                            ? `Check #${p.check_number}`
                            : p.card_last_four
                              ? `×${p.card_last_four}`
                              : "—"}
                        </td>
                        <td className="text-muted small">{p.notes || "—"}</td>
                        <td className="text-end fw-semibold">
                          {fmt$(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── summary ─────────────────────────────────────── */}
          <div className="row justify-content-end">
            <div className="col-12 col-md-6">
              <div className="card">
                <div className="card-header d-flex align-items-center gap-2">
                  <i className="bi bi-calculator" aria-hidden="true" />
                  <span className="fw-semibold">Summary</span>
                </div>
                <div className="card-body p-0">
                  <table
                    className="table table-sm mb-0"
                    aria-label="Statement summary"
                  >
                    <tbody>
                      {/* Balance Forward — only when date_from is active AND
                          there is a net positive prior balance (unpaid charges
                          carried over). Shown at the top to convey it is added
                          to the period charges. */}
                      {applied.dateFrom && data.summary.opening_balance > 0 && (
                        <tr>
                          <td className="ps-3">
                            Balance Forward
                            <small
                              className="d-block text-muted"
                              style={{ fontSize: "0.72rem" }}
                            >
                              before{" "}
                              {new Date(applied.dateFrom).toLocaleDateString()}
                            </small>
                          </td>
                          <td className="text-end pe-3">
                            {fmt$(data.summary.opening_balance)}
                          </td>
                        </tr>
                      )}
                      <tr>
                        <td className="ps-3">Subtotal</td>
                        <td className="text-end pe-3">
                          {fmt$(data.summary.subtotal)}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3">Tax</td>
                        <td className="text-end pe-3">
                          {fmt$(data.summary.tax_total)}
                        </td>
                      </tr>
                      <tr className="fw-semibold border-top">
                        <td className="ps-3">
                          {applied.dateFrom
                            ? "Period Charges"
                            : "Total Charges"}
                        </td>
                        <td className="text-end pe-3">
                          {fmt$(data.summary.total_charges)}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3">
                          {applied.dateFrom
                            ? "Period Payments"
                            : "Total Payments"}
                        </td>
                        <td className="text-end pe-3">
                          {fmt$(data.summary.total_payments)}
                        </td>
                      </tr>
                      {/* Prior Payments Applied — only when date_from is active
                          AND there is a net prior credit (prior payments exceeded
                          prior charges). Shown as a positive value that reduces
                          the balance, after period payments, so the math reads:
                          Period Charges − Period Payments − Prior Payments = Balance Due */}
                      {applied.dateFrom && data.summary.opening_balance < 0 && (
                        <tr>
                          <td className="ps-3">
                            Prior Payments Applied
                            <small
                              className="d-block text-muted"
                              style={{ fontSize: "0.72rem" }}
                            >
                              before{" "}
                              {new Date(applied.dateFrom).toLocaleDateString()}
                            </small>
                          </td>
                          <td className="text-end pe-3">
                            {fmt$(Math.abs(data.summary.opening_balance))}
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot>
                      <tr
                        className={`fw-bold fs-5 border-top ${data.summary.balance_due > 0 ? "text-danger" : "text-success"}`}
                      >
                        <td className="ps-3">Balance Due</td>
                        <td className="text-end pe-3">
                          {fmt$(data.summary.balance_due)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default StatementPage;

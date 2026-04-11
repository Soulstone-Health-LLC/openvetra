import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as chargesApi from "../../../api/charges.js";
import * as serviceItemsApi from "../../../api/serviceItems.js";
import * as vaccinationsApi from "../../../api/vaccinations.js";
import * as prescriptionsApi from "../../../api/prescriptions.js";
import * as labResultsApi from "../../../api/labResults.js";
import * as paymentsApi from "../../../api/payments.js";
import * as allocationsApi from "../../../api/allocations.js";
import LoadingSpinner from "../../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../../components/common/ErrorAlert.jsx";
import DateInput from "../../../components/common/DateInput.jsx";
import CurrencyInput from "../../../components/common/CurrencyInput.jsx";
import PercentInput from "../../../components/common/PercentInput.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";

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

// ─── CorrectChargeModal ───────────────────────────────────────────────────────

const CorrectChargeModal = ({ show, charge, onClose, onSaved }) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);
  const [form, setForm] = useState({
    quantity: "1",
    unit_price: "",
    is_taxable: false,
    tax_rate: "0",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (show && charge) {
      setError(null);
      setSaving(false);
      setForm({
        quantity: String(charge.quantity ?? 1),
        unit_price: charge.unit_price != null ? String(charge.unit_price) : "",
        is_taxable: charge.is_taxable ?? false,
        tax_rate: String(charge.tax_rate ?? 0),
      });
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, charge]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const unit_price = parseFloat(form.unit_price);
    if (!unit_price || unit_price <= 0) {
      setError("Unit price must be a positive number.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await chargesApi.correctCharge(charge._id, {
        quantity: parseFloat(form.quantity) || 1,
        unit_price,
        is_taxable: form.is_taxable,
        tax_rate: parseFloat(form.tax_rate) || 0,
      });
      toast.success("Charge corrected.");
      bsModalRef.current?.hide();
      onSaved(res.data);
    } catch (err) {
      setError(err?.response?.data?.message ?? "Failed to correct charge.");
      setSaving(false);
    }
  };

  const previewTotal = () => {
    const qty = parseFloat(form.quantity) || 1;
    const price = parseFloat(form.unit_price) || 0;
    const rate = form.is_taxable ? parseFloat(form.tax_rate) || 0 : 0;
    const tax = qty * price * (rate / 100);
    return qty * price + tax;
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="correctChargeModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <div className="modal-header">
            <h5 className="modal-title" id="correctChargeModalLabel">
              Correct Charge
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={() => bsModalRef.current?.hide()}
              aria-label="Close"
            />
          </div>
          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {charge && (
                <div
                  className="mb-3 p-3 bg-light rounded small"
                  style={{ color: "#212529" }}
                >
                  <div className="fw-semibold mb-2">{charge.description}</div>
                  <div className="row g-1" style={{ color: "#6c757d" }}>
                    <div className="col-5">Patient</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {charge.patient_id?.name ?? "—"}
                    </div>
                    <div className="col-5">Source type</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {SOURCE_TYPE_LABELS[charge.source_type] ??
                        charge.source_type}
                    </div>
                    <div className="col-5">Posted</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {fmtDate(charge.posted_at)}
                    </div>
                    <div className="col-5">Qty × price</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {charge.quantity} × {fmt$(charge.unit_price)}
                    </div>
                    <div className="col-5">Current total</div>
                    <div
                      className="col-7 fw-semibold"
                      style={{ color: "#212529" }}
                    >
                      {fmt$(charge.total_amount)}
                    </div>
                  </div>
                </div>
              )}
              {error && (
                <div className="alert alert-danger py-2 small">
                  {error}
                  <button
                    type="button"
                    className="btn-close float-end"
                    onClick={() => setError(null)}
                    aria-label="Dismiss"
                  />
                </div>
              )}
              <div className="row g-3">
                <div className="col-6">
                  <label className="form-label" htmlFor="correct-qty">
                    Quantity
                  </label>
                  <input
                    id="correct-qty"
                    name="quantity"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="form-control"
                    value={form.quantity}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="col-6">
                  <CurrencyInput
                    id="correct-price"
                    name="unit_price"
                    label="Unit Price"
                    required
                    value={form.unit_price}
                    onChange={(v) => setForm((f) => ({ ...f, unit_price: v }))}
                  />
                </div>
                <div className="col-12">
                  <div className="form-check">
                    <input
                      id="correct-taxable"
                      name="is_taxable"
                      type="checkbox"
                      className="form-check-input"
                      checked={form.is_taxable}
                      onChange={handleChange}
                    />
                    <label
                      className="form-check-label"
                      htmlFor="correct-taxable"
                    >
                      Taxable
                    </label>
                  </div>
                </div>
                {form.is_taxable && (
                  <div className="col-6">
                    <PercentInput
                      id="correct-tax-rate"
                      name="tax_rate"
                      label="Tax Rate"
                      value={form.tax_rate}
                      onChange={(v) => setForm((f) => ({ ...f, tax_rate: v }))}
                    />
                  </div>
                )}
                <div className="col-12">
                  <div
                    className="p-2 bg-light rounded d-flex justify-content-between"
                    style={{ color: "#212529" }}
                  >
                    <span className="text-muted small">New total</span>
                    <span className="fw-semibold">{fmt$(previewTotal())}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => bsModalRef.current?.hide()}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save Correction"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// ─── AllocateModal ────────────────────────────────────────────────────────────

const AllocateModal = ({ show, charge, onClose, onSuccess }) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);
  const [payments, setPayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [form, setForm] = useState({ payment_id: "", amount: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (show && charge) {
      setError(null);
      setSaving(false);
      setPayments([]);
      setForm({
        payment_id: "",
        amount:
          charge.remaining_balance != null
            ? String(charge.remaining_balance.toFixed(2))
            : "",
        notes: "",
      });
      setLoadingPayments(true);
      paymentsApi
        .getUnallocated({
          client_id: charge.client_id,
          filter: "unallocated",
          limit: 100,
        })
        .then((res) => setPayments(res.data.data))
        .catch(() => setError("Failed to load payments for this client."))
        .finally(() => setLoadingPayments(false));
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, charge]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.payment_id) {
      setError("Please select a payment.");
      return;
    }
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0) {
      setError("Amount must be a positive number.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await allocationsApi.create({
        payment_id: form.payment_id,
        charge_id: charge._id,
        amount,
        notes: form.notes || undefined,
      });
      toast.success("Payment allocated.");
      bsModalRef.current?.hide();
      onSuccess();
    } catch (err) {
      setError(err?.response?.data?.message ?? "Failed to create allocation.");
      setSaving(false);
    }
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="allocateModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <div className="modal-header">
            <h5 className="modal-title" id="allocateModalLabel">
              Allocate Payment
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={() => bsModalRef.current?.hide()}
              aria-label="Close"
            />
          </div>
          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {charge && (
                <div
                  className="mb-3 p-3 bg-light rounded small"
                  style={{ color: "#212529" }}
                >
                  <div className="fw-semibold mb-2">{charge.description}</div>
                  <div className="row g-1" style={{ color: "#6c757d" }}>
                    <div className="col-5">Patient</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {charge.patient_id?.name ?? "—"}
                    </div>
                    <div className="col-5">Source type</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {SOURCE_TYPE_LABELS[charge.source_type] ??
                        charge.source_type}
                    </div>
                    <div className="col-5">Posted</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {fmtDate(charge.posted_at)}
                    </div>
                    <div className="col-5">Total charge</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {fmt$(charge.total_amount)}
                    </div>
                    <div className="col-5">Remaining</div>
                    <div
                      className="col-7 fw-semibold"
                      style={{ color: "#212529" }}
                    >
                      {fmt$(charge.remaining_balance)}
                    </div>
                  </div>
                </div>
              )}
              {error && (
                <div className="alert alert-danger py-2 small">
                  {error}
                  <button
                    type="button"
                    className="btn-close float-end"
                    onClick={() => setError(null)}
                    aria-label="Dismiss"
                  />
                </div>
              )}
              {loadingPayments ? (
                <LoadingSpinner message="Loading payments…" />
              ) : payments.length === 0 && !loadingPayments ? (
                <div className="alert alert-info mb-3">
                  No payments with available balance found for this client.
                </div>
              ) : (
                <div className="mb-3">
                  <label className="form-label" htmlFor="alloc-payment">
                    Payment <span className="text-danger">*</span>
                  </label>
                  <select
                    id="alloc-payment"
                    name="payment_id"
                    className="form-select"
                    value={form.payment_id}
                    onChange={handleChange}
                    required
                  >
                    <option value="">— Select a payment —</option>
                    {payments.map((p) => (
                      <option key={p._id} value={p._id}>
                        {fmtDate(p.payment_date)} · {p.payment_method} ·{" "}
                        {fmt$(p.amount)} (avail. {fmt$(p.remaining)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="mb-3">
                <CurrencyInput
                  id="alloc-amount"
                  name="amount"
                  label="Amount"
                  required
                  value={form.amount}
                  onChange={(v) => setForm((f) => ({ ...f, amount: v }))}
                />
              </div>
              <div className="mb-3">
                <label className="form-label" htmlFor="alloc-notes">
                  Notes
                </label>
                <textarea
                  id="alloc-notes"
                  name="notes"
                  className="form-control"
                  rows={2}
                  value={form.notes}
                  onChange={handleChange}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => bsModalRef.current?.hide()}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || loadingPayments}
              >
                {saving ? "Saving…" : "Allocate"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// ─── PostedChargesPage ────────────────────────────────────────────────────────

const PostedChargesPage = () => {
  const [charges, setCharges] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [patientInput, setPatientInput] = useState("");
  const [patientFilter, setPatientFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [actioning, setActioning] = useState(null);
  const [correctCharge, setCorrectCharge] = useState(null);
  const [allocateCharge, setAllocateCharge] = useState(null);
  const [deleteCharge, setDeleteCharge] = useState(null);
  const [confirmAutoAllocate, setConfirmAutoAllocate] = useState(false);
  const [autoAllocating, setAutoAllocating] = useState(false);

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

  const applyPatientFilter = () => {
    setPage(1);
    setPatientFilter(patientInput);
  };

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
        <Link
          to="/admin/ledger"
          className="btn btn-link p-0 text-muted text-decoration-none"
        >
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Ledger
        </Link>
        <h1 className="h3 mb-0">Posted Charges</h1>
        {!loading && (
          <span className="text-muted small ms-auto">
            {total.toLocaleString()} charge{total !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      <div className="card">
        <div className="card-body">
          {/* Filters */}
          <div className="row g-3 mb-3 px-1">
            <div className="col-md-4">
              <label className="form-label" htmlFor="charges-patient">
                Patient
              </label>
              <div className="input-group">
                <input
                  id="charges-patient"
                  type="search"
                  className="form-control"
                  placeholder="Search by patient name…"
                  value={patientInput}
                  onChange={(e) => setPatientInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") applyPatientFilter();
                  }}
                />
                <button
                  className="btn btn-outline-secondary"
                  type="button"
                  onClick={applyPatientFilter}
                  aria-label="Search"
                >
                  <i className="bi bi-search" aria-hidden="true" />
                </button>
              </div>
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
        }}
      />
      <AllocateModal
        show={allocateCharge != null}
        charge={allocateCharge}
        onClose={() => setAllocateCharge(null)}
        onSuccess={() => {
          setAllocateCharge(null);
          load();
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

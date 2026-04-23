import { useState, useEffect, useRef } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as paymentsApi from "../../api/payments.js";
import * as allocationsApi from "../../api/allocations.js";
import { formatCurrency, formatDate } from "../../utils/formatters.js";
import LoadingSpinner from "./LoadingSpinner.jsx";
import CurrencyInput from "./CurrencyInput.jsx";

const SOURCE_TYPE_LABELS = {
  service_item: "Service",
  vaccination: "Vaccination",
  prescription: "Prescription",
  lab_result: "Lab",
};

/**
 * Modal for allocating an existing payment to a posted charge.
 *
 * Props:
 *   show       {boolean}   – whether the modal should be visible
 *   charge     {object}    – the posted charge document (must include client_id)
 *   onClose    {function}  – called when the modal closes (cancel or backdrop)
 *   onSuccess  {function}  – called after a successful allocation
 */
const AllocateModal = ({ show, charge, onClose, onSuccess }) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);
  const [payments, setPayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [form, setForm] = useState({ payment_id: "", amount: "", notes: "" });
  const selectedPayment =
    payments.find((p) => p._id === form.payment_id) ?? null;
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
    if (name === "payment_id") {
      const chosen = payments.find((p) => p._id === value) ?? null;
      const chargeBalance = charge?.remaining_balance ?? 0;
      const available = chosen?.remaining ?? chargeBalance;
      const capped = Math.min(chargeBalance, available);
      setForm((f) => ({
        ...f,
        payment_id: value,
        amount: chosen ? String(capped.toFixed(2)) : f.amount,
      }));
      return;
    }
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
    if (selectedPayment && amount > selectedPayment.remaining + 0.001) {
      setError(
        `Amount exceeds the available balance for this payment. Available: ${formatCurrency(selectedPayment.remaining)}`,
      );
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
                      {formatDate(charge.posted_at)}
                    </div>
                    <div className="col-5">Total charge</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {formatCurrency(charge.total_amount)}
                    </div>
                    <div className="col-5">Remaining</div>
                    <div
                      className="col-7 fw-semibold"
                      style={{ color: "#212529" }}
                    >
                      {formatCurrency(charge.remaining_balance)}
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
                        {formatDate(p.payment_date)} · {p.payment_method} ·{" "}
                        {formatCurrency(p.amount)} (avail.{" "}
                        {formatCurrency(p.remaining)})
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

export default AllocateModal;

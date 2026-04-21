import { useState, useEffect, useRef } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as chargesApi from "../../api/charges.js";
import { formatCurrency, formatDate } from "../../utils/formatters.js";
import CurrencyInput from "./CurrencyInput.jsx";
import PercentInput from "./PercentInput.jsx";

const SOURCE_TYPE_LABELS = {
  service_item: "Service",
  vaccination: "Vaccination",
  prescription: "Prescription",
  lab_result: "Lab",
};

/**
 * Modal for correcting a posted charge's quantity, unit price, and tax.
 *
 * Props:
 *   show       {boolean}   – whether the modal should be visible
 *   charge     {object}    – the posted charge document
 *   onClose    {function}  – called when the modal closes (cancel or backdrop)
 *   onSaved    {function}  – called with the updated charge document on success
 */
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

  const previewTotal = () => {
    const qty = parseFloat(form.quantity) || 1;
    const price = parseFloat(form.unit_price) || 0;
    const rate = form.is_taxable ? parseFloat(form.tax_rate) || 0 : 0;
    const tax = qty * price * (rate / 100);
    return qty * price + tax;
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
                      {formatDate(charge.posted_at)}
                    </div>
                    <div className="col-5">Qty × price</div>
                    <div className="col-7" style={{ color: "#212529" }}>
                      {charge.quantity} × {formatCurrency(charge.unit_price)}
                    </div>
                    <div className="col-5">Current total</div>
                    <div
                      className="col-7 fw-semibold"
                      style={{ color: "#212529" }}
                    >
                      {formatCurrency(charge.total_amount)}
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
                    <span className="fw-semibold">
                      {formatCurrency(previewTotal())}
                    </span>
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

export default CorrectChargeModal;

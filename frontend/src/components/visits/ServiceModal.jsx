import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as servicesApi from "../../api/services.js";

const EMPTY = {
  service_name: "",
  quantity: 1,
  unit_price: "",
  is_taxable: false,
  tax_rate: 0,
  notes: "",
};

/**
 * ServiceModal
 *
 * Props:
 *   show         — boolean
 *   onClose      — called when modal is dismissed without saving
 *   onSaved      — called with the created/updated service item document
 *   visitId      — string
 *   patientId    — string
 *   clientId     — string
 *   locationId   — string
 *   item         — existing service item document for edit mode (optional)
 */
const ServiceModal = ({
  show,
  onClose,
  onSaved,
  visitId,
  patientId,
  clientId,
  locationId,
  item,
}) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);

  const [form, setForm] = useState(EMPTY);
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
    if (show) {
      setError(null);
      setForm(
        item
          ? {
              service_name: item.service_name ?? "",
              quantity: item.quantity ?? 1,
              unit_price: item.unit_price ?? "",
              is_taxable: item.is_taxable ?? false,
              tax_rate: item.tax_rate ?? 0,
              notes: item.notes ?? "",
            }
          : EMPTY,
      );
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, item]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === "checkbox") {
      setForm((prev) => ({ ...prev, [name]: checked }));
    } else if (type === "number") {
      setForm((prev) => ({
        ...prev,
        [name]: value === "" ? "" : Number(value),
      }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const qty = Number(form.quantity) || 0;
  const price = Number(form.unit_price) || 0;
  const rate = form.is_taxable ? Number(form.tax_rate) || 0 : 0;
  const taxAmount = qty * price * (rate / 100);
  const total = qty * price + taxAmount;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.service_name.trim()) {
      setError("Service name is required.");
      return;
    }
    if (form.unit_price === "" || isNaN(Number(form.unit_price))) {
      setError("Unit price is required.");
      return;
    }
    if (!form.quantity || Number(form.quantity) < 1) {
      setError("Quantity must be at least 1.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        client_id: clientId,
        patient_id: patientId,
        visit_id: visitId,
        location_id: locationId,
        service_name: form.service_name.trim(),
        quantity: Number(form.quantity),
        unit_price: Number(form.unit_price),
        is_taxable: form.is_taxable,
        tax_rate: form.is_taxable ? Number(form.tax_rate) : 0,
        notes: form.notes.trim() || undefined,
      };
      const res = item
        ? await servicesApi.update(item._id, payload)
        : await servicesApi.create(payload);
      toast.success(item ? "Service updated." : "Service added.");
      onSaved(res.data);
    } catch {
      setError("Failed to save service. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="serviceModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-header">
              <h5 className="modal-title" id="serviceModalLabel">
                {item ? "Edit Service" : "Add Service"}
              </h5>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={onClose}
              />
            </div>
            <div className="modal-body">
              {error && (
                <div className="alert alert-danger py-2 small">{error}</div>
              )}
              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Service Name <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  name="service_name"
                  className="form-control"
                  value={form.service_name}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">
                    Quantity <span className="text-danger">*</span>
                  </label>
                  <input
                    type="number"
                    name="quantity"
                    className="form-control"
                    min="1"
                    value={form.quantity}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">
                    Unit Price ($) <span className="text-danger">*</span>
                  </label>
                  <input
                    type="number"
                    name="unit_price"
                    className="form-control"
                    min="0"
                    step="0.01"
                    value={form.unit_price}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="col-sm-4 d-flex flex-column justify-content-end">
                  <div className="form-check">
                    <input
                      type="checkbox"
                      name="is_taxable"
                      id="is_taxable"
                      className="form-check-input"
                      checked={form.is_taxable}
                      onChange={handleChange}
                    />
                    <label className="form-check-label" htmlFor="is_taxable">
                      Taxable
                    </label>
                  </div>
                </div>
              </div>
              {form.is_taxable && (
                <div className="mb-3">
                  <label className="form-label fw-semibold">Tax Rate (%)</label>
                  <input
                    type="number"
                    name="tax_rate"
                    className="form-control"
                    min="0"
                    step="0.01"
                    value={form.tax_rate}
                    onChange={handleChange}
                  />
                </div>
              )}
              {qty > 0 && price > 0 && (
                <div className="mb-3 p-2 bg-light rounded small text-secondary">
                  {qty} × ${price.toFixed(2)}
                  {form.is_taxable &&
                    rate > 0 &&
                    ` + $${taxAmount.toFixed(2)} tax`}
                  {" = "}
                  <strong className="text-dark">${total.toFixed(2)}</strong>
                </div>
              )}
              <div className="mb-0">
                <label className="form-label fw-semibold">Notes</label>
                <textarea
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
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-1"
                      role="status"
                      aria-hidden="true"
                    />
                    Saving…
                  </>
                ) : item ? (
                  "Save Changes"
                ) : (
                  "Add Service"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ServiceModal;

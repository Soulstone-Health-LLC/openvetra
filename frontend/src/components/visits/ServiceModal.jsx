import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as servicesApi from "../../api/services.js";
import CodePicker from "../common/CodePicker.jsx";

const EMPTY = {
  service_name: "",
  quantity: 1,
  unit_price: "",
  is_taxable: false,
  tax_rate: 0,
  notes: "",
};

const fmt = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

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
 *   visitDate    — ISO string of the visit/appointment date (for filtering existing)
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
  visitDate,
  item,
}) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);

  // tabs: "new" | "existing"
  const [activeTab, setActiveTab] = useState("new");

  // ── new service form state ──
  const [form, setForm] = useState(EMPTY);
  const [serviceMode, setServiceMode] = useState("catalog");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  // ── existing services state ──
  const [existing, setExisting] = useState([]);
  const [existingLoading, setExistingLoading] = useState(false);
  const [associating, setAssociating] = useState(null); // svc._id being linked

  // Initialise Bootstrap modal once
  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show/hide + populate form; load existing services when opening
  useEffect(() => {
    if (show) {
      setApiError(null);
      setErrors({});
      setServiceMode(item ? "manual" : "catalog");
      setActiveTab("new");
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

      if (patientId) {
        setExistingLoading(true);
        servicesApi
          .getByPatient(patientId)
          .then((res) => setExisting(res.data ?? []))
          .catch(() => setExisting([]))
          .finally(() => setExistingLoading(false));
      }

      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, item, patientId]);

  // ── new service handlers ──────────────────────────────────────────────────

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
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleServiceNameChange = (text, entry) => {
    setForm((f) => {
      const updates = { service_name: text };
      if (entry) {
        if (entry.amount != null) updates.unit_price = String(entry.amount);
        if (entry.tax_rate != null) {
          updates.tax_rate = entry.tax_rate;
          updates.is_taxable = entry.tax_rate > 0;
        }
      }
      return { ...f, ...updates };
    });
    if (errors.service_name)
      setErrors((prev) => ({ ...prev, service_name: undefined }));
  };

  const validate = () => {
    const errs = {};
    if (!form.service_name.trim())
      errs.service_name = "Service name is required.";
    if (form.unit_price === "" || isNaN(Number(form.unit_price)))
      errs.unit_price = "Unit price is required.";
    if (!form.quantity || Number(form.quantity) < 1)
      errs.quantity = "Quantity must be at least 1.";
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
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
      setApiError("Failed to save service. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ── existing service handler ──────────────────────────────────────────────

  const handleAssociate = async (svc) => {
    setAssociating(svc._id);
    try {
      const res = await servicesApi.update(svc._id, { visit_id: visitId });
      toast.success("Service associated with this visit.");
      onSaved(res.data);
    } catch {
      toast.error("Failed to associate service.");
    } finally {
      setAssociating(null);
    }
  };

  const visitDateStr = visitDate
    ? new Date(visitDate).toISOString().slice(0, 10)
    : null;

  const unlinked = existing.filter((svc) => {
    if (svc.status === "in error") return false;
    if (visitId && String(svc.visit_id) === String(visitId)) return false;
    if (visitDateStr) {
      const svcDate = svc.createdAt
        ? new Date(svc.createdAt).toISOString().slice(0, 10)
        : null;
      if (svcDate !== visitDateStr) return false;
    }
    return true;
  });

  // Services that exist for this patient but were filtered out by date
  const otherDateCount =
    visitDateStr > 0
      ? existing.filter((svc) => {
          if (svc.status === "in error") return false;
          if (visitId && String(svc.visit_id) === String(visitId)) return false;
          const svcDate = svc.createdAt
            ? new Date(svc.createdAt).toISOString().slice(0, 10)
            : null;
          return svcDate !== visitDateStr;
        }).length
      : 0;

  // Computed totals for preview
  const qty = Number(form.quantity) || 0;
  const price = Number(form.unit_price) || 0;
  const rate = form.is_taxable ? Number(form.tax_rate) || 0 : 0;
  const taxAmount = qty * price * (rate / 100);
  const total = qty * price + taxAmount;

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="serviceModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          {/* ── Modal header ── */}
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

          {/* ── Tabs ── */}
          {!item && (
            <div className="border-bottom px-3">
              <ul className="nav nav-underline nav-fill" role="tablist">
                <li className="nav-item" role="presentation">
                  <button
                    className={`nav-link${activeTab === "new" ? " active" : ""}`}
                    role="tab"
                    aria-selected={activeTab === "new"}
                    onClick={() => setActiveTab("new")}
                  >
                    <i className="bi bi-plus-circle me-1" aria-hidden="true" />
                    New Service
                  </button>
                </li>
                <li className="nav-item" role="presentation">
                  <button
                    className={`nav-link${activeTab === "existing" ? " active" : ""}`}
                    role="tab"
                    aria-selected={activeTab === "existing"}
                    onClick={() => setActiveTab("existing")}
                  >
                    <i className="bi bi-link-45deg me-1" aria-hidden="true" />
                    Link Existing
                    {unlinked.length > 0 && (
                      <span className="badge bg-secondary ms-2">
                        {unlinked.length}
                      </span>
                    )}
                  </button>
                </li>
              </ul>
            </div>
          )}

          {/* ── New Service tab ── */}
          {(activeTab === "new" || item) && (
            <form onSubmit={handleSubmit} noValidate>
              <div className="modal-body">
                {apiError && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {apiError}
                  </div>
                )}

                {/* Service name — catalog / manual toggle */}
                <div className="mb-3">
                  <div
                    className="btn-group btn-group-sm mb-3"
                    role="group"
                    aria-label="Service entry mode"
                  >
                    <button
                      type="button"
                      className={`btn ${serviceMode === "catalog" ? "btn-secondary" : "btn-outline-secondary"}`}
                      onClick={() => setServiceMode("catalog")}
                    >
                      <i className="bi bi-search me-1" aria-hidden="true" />
                      Search Catalog
                    </button>
                    <button
                      type="button"
                      className={`btn ${serviceMode === "manual" ? "btn-secondary" : "btn-outline-secondary"}`}
                      onClick={() => setServiceMode("manual")}
                    >
                      <i className="bi bi-pencil me-1" aria-hidden="true" />
                      Enter Manually
                    </button>
                  </div>

                  {serviceMode === "catalog" ? (
                    <CodePicker
                      id="svc-service_name"
                      name="service_name"
                      codeType="service"
                      label="Service Name"
                      required
                      placeholder="Search service catalog…"
                      maxLength={200}
                      value={form.service_name}
                      onChange={handleServiceNameChange}
                      error={errors.service_name}
                    />
                  ) : (
                    <div>
                      <label htmlFor="svc-service_name" className="form-label">
                        Service Name{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id="svc-service_name"
                        name="service_name"
                        type="text"
                        className={`form-control${errors.service_name ? " is-invalid" : ""}`}
                        value={form.service_name}
                        onChange={handleChange}
                        maxLength={200}
                        placeholder="e.g. Office Visit, Blood Panel"
                      />
                      {errors.service_name && (
                        <div className="invalid-feedback">
                          {errors.service_name}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="row g-3">
                  {/* Quantity */}
                  <div className="col-sm-4">
                    <label htmlFor="svc-quantity" className="form-label">
                      Quantity{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="svc-quantity"
                      name="quantity"
                      type="number"
                      min="1"
                      className={`form-control${errors.quantity ? " is-invalid" : ""}`}
                      value={form.quantity}
                      onChange={handleChange}
                    />
                    {errors.quantity && (
                      <div className="invalid-feedback">{errors.quantity}</div>
                    )}
                  </div>

                  {/* Unit Price */}
                  <div className="col-sm-4">
                    <label htmlFor="svc-unit_price" className="form-label">
                      Unit Price ($){" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="svc-unit_price"
                      name="unit_price"
                      type="number"
                      min="0"
                      step="0.01"
                      className={`form-control${errors.unit_price ? " is-invalid" : ""}`}
                      value={form.unit_price}
                      onChange={handleChange}
                    />
                    {errors.unit_price && (
                      <div className="invalid-feedback">
                        {errors.unit_price}
                      </div>
                    )}
                  </div>

                  {/* Taxable toggle */}
                  <div className="col-sm-4 d-flex flex-column justify-content-end">
                    <div className="form-check mb-1">
                      <input
                        type="checkbox"
                        name="is_taxable"
                        id="svc-is_taxable"
                        className="form-check-input"
                        checked={form.is_taxable}
                        onChange={handleChange}
                      />
                      <label
                        className="form-check-label"
                        htmlFor="svc-is_taxable"
                      >
                        Taxable
                      </label>
                    </div>
                  </div>

                  {/* Tax Rate */}
                  {form.is_taxable && (
                    <div className="col-sm-4">
                      <label htmlFor="svc-tax_rate" className="form-label">
                        Tax Rate (%)
                      </label>
                      <input
                        id="svc-tax_rate"
                        name="tax_rate"
                        type="number"
                        min="0"
                        step="0.01"
                        className="form-control"
                        value={form.tax_rate}
                        onChange={handleChange}
                      />
                    </div>
                  )}

                  {/* Total preview */}
                  {qty > 0 && price > 0 && (
                    <div className="col-12">
                      <div className="p-2 bg-light rounded small text-secondary">
                        {qty} × ${price.toFixed(2)}
                        {form.is_taxable &&
                          rate > 0 &&
                          ` + $${taxAmount.toFixed(2)} tax`}
                        {" = "}
                        <strong className="text-dark">
                          ${total.toFixed(2)}
                        </strong>
                      </div>
                    </div>
                  )}

                  {/* Notes */}
                  <div className="col-12">
                    <label htmlFor="svc-notes" className="form-label">
                      Notes
                    </label>
                    <textarea
                      id="svc-notes"
                      name="notes"
                      className="form-control"
                      rows={2}
                      value={form.notes}
                      onChange={handleChange}
                      maxLength={2000}
                    />
                  </div>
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
          )}

          {/* ── Link Existing tab ── */}
          {activeTab === "existing" && !item && (
            <>
              <div className="modal-body">
                {existingLoading ? (
                  <div className="text-center py-4">
                    <div
                      className="spinner-border spinner-border-sm"
                      role="status"
                    >
                      <span className="visually-hidden">Loading…</span>
                    </div>
                  </div>
                ) : unlinked.length === 0 ? (
                  <div className="text-center py-3">
                    <p className="text-secondary small fst-italic mb-1">
                      {visitDateStr
                        ? `No unlinked services found for ${fmt(visitDate)}.`
                        : "No unlinked services found for this patient."}
                    </p>
                    {otherDateCount > 0 && (
                      <p className="text-secondary small mb-0">
                        {otherDateCount} service
                        {otherDateCount !== 1 ? "s" : ""} exist
                        {otherDateCount === 1 ? "s" : ""} on other dates but are
                        not shown.
                      </p>
                    )}
                  </div>
                ) : (
                  <ul
                    className="list-group list-group-flush"
                    style={{ backgroundColor: "#fff", color: "#212529" }}
                  >
                    {unlinked.map((svc) => (
                      <li
                        key={svc._id}
                        className="list-group-item d-flex align-items-start justify-content-between gap-3 px-0 py-2"
                        style={{ backgroundColor: "#fff", color: "#212529" }}
                      >
                        <div className="min-w-0 flex-grow-1">
                          <div className="fw-semibold small">
                            {svc.service_name}
                          </div>
                          <div className="small text-secondary">
                            {[
                              `${svc.quantity} × $${Number(svc.unit_price).toFixed(2)}`,
                              `$${Number(svc.total_amount).toFixed(2)}`,
                              fmt(svc.createdAt),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleAssociate(svc)}
                            disabled={associating === svc._id}
                          >
                            {associating === svc._id ? (
                              <span
                                className="spinner-border spinner-border-sm"
                                role="status"
                                aria-hidden="true"
                              />
                            ) : (
                              <>
                                <i
                                  className="bi bi-link-45deg me-1"
                                  aria-hidden="true"
                                />
                                Link
                              </>
                            )}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onClose}
                >
                  Close
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ServiceModal;

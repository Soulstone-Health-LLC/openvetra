import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as serviceItemsApi from "../../../api/serviceItems.js";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as visitsApi from "../../../api/visits.js";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import PatientClientPicker from "../../../components/common/PatientClientPicker.jsx";
import CodePicker from "../../../components/common/CodePicker.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { value: "recorded", label: "Recorded" },
  { value: "in error", label: "In Error" },
];

const EMPTY_FORM = {
  patient_id: "",
  client_id: "",
  visit_id: "",
  location_id: "",
  service_name: "",
  quantity: "1",
  unit_price: "",
  is_taxable: false,
  tax_rate: "0",
  status: "recorded",
  notes: "",
};

// ─── main page ────────────────────────────────────────────────────────────────

const ServiceItemFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState(EMPTY_FORM);
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [serviceMode, setServiceMode] = useState("catalog");

  // Visits filtered to the selected patient
  const patientVisits = visits.filter(
    (v) => String(v.patient_id) === form.patient_id,
  );

  // Computed totals (mirrors backend pre-save hook)
  const qty = parseFloat(form.quantity) || 0;
  const price = parseFloat(form.unit_price) || 0;
  const rate = form.is_taxable ? parseFloat(form.tax_rate) || 0 : 0;
  const taxAmount = qty * price * (rate / 100);
  const totalAmount = qty * price + taxAmount;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const calls = [
          patientsApi.getAll(),
          clientsApi.getAll(),
          locationsApi.getAll(),
          visitsApi.getAll(),
        ];
        if (!isNew) calls.push(serviceItemsApi.getById(id));

        const results = await Promise.all(calls);
        if (cancelled) return;

        const rawPatients = results[0].data ?? [];
        setPatients(
          rawPatients.filter((p) => p.is_active !== false && !p.is_deceased),
        );
        setClients(
          (results[1].data ?? []).filter((c) => c.is_active !== false),
        );
        setLocations(
          (results[2].data ?? []).filter((l) => l.is_active !== false),
        );
        setVisits(results[3].data ?? []);

        if (!isNew) {
          const si = results[4].data;
          const ownerPatient = rawPatients.find(
            (p) => String(p._id) === String(si.patient_id),
          );
          setForm({
            patient_id: si.patient_id ? String(si.patient_id) : "",
            client_id: ownerPatient?.primary_client_id
              ? String(ownerPatient.primary_client_id)
              : "",
            visit_id: si.visit_id ? String(si.visit_id) : "",
            location_id: si.location_id ? String(si.location_id) : "",
            service_name: si.service_name ?? "",
            quantity: si.quantity != null ? String(si.quantity) : "1",
            unit_price: si.unit_price != null ? String(si.unit_price) : "",
            is_taxable: si.is_taxable ?? false,
            tax_rate: si.tax_rate != null ? String(si.tax_rate) : "0",
            status: si.status ?? "recorded",
            notes: si.notes ?? "",
          });
        }
      } catch {
        if (!cancelled) setApiError("Failed to load form data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  // ── form logic ────────────────────────────────────────────────────────────

  const validate = () => {
    const errs = {};
    if (!form.patient_id) errs.patient_id = "Patient is required.";
    if (!form.location_id) errs.location_id = "Location is required.";
    if (!form.service_name.trim())
      errs.service_name = "Service name is required.";
    if (form.unit_price === "" || isNaN(parseFloat(form.unit_price)))
      errs.unit_price = "Unit price is required.";
    if (
      form.quantity === "" ||
      isNaN(parseFloat(form.quantity)) ||
      parseFloat(form.quantity) <= 0
    )
      errs.quantity = "Quantity must be greater than zero.";
    return errs;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleCurrencyBlur = (e) => {
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) {
      setForm((f) => ({ ...f, unit_price: val.toFixed(2) }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      const firstKey = Object.keys(errs)[0];
      document
        .getElementById(firstKey)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSaving(true);
    setApiError(null);
    try {
      const payload = {
        patient_id: form.patient_id,
        location_id: form.location_id,
        service_name: form.service_name.trim(),
        quantity: parseFloat(form.quantity),
        unit_price: parseFloat(form.unit_price),
        is_taxable: form.is_taxable,
        tax_rate: form.is_taxable ? parseFloat(form.tax_rate) || 0 : 0,
        status: form.status,
      };

      if (isNew) {
        payload.client_id = form.client_id || undefined;
      }

      payload.visit_id = form.visit_id || null;
      payload.notes = form.notes.trim() || null;

      if (isNew) {
        await serviceItemsApi.create(payload);
      } else {
        await serviceItemsApi.update(id, payload);
      }

      toast.success(isNew ? "Service item recorded." : "Service item saved.");
      navigate("/admin/services");
    } catch (err) {
      setApiError(
        err?.response?.data?.message ?? "Failed to save service item.",
      );
      setSaving(false);
    }
  };

  const handleDelete = () => {
    setConfirm({
      title: "Delete Service Item",
      message: `Permanently delete "${form.service_name}"? This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setDeleting(true);
        try {
          await serviceItemsApi.remove(id);
          toast.success("Service item deleted.");
          navigate("/admin/services");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to delete service item.",
          );
          setDeleting(false);
        }
      },
    });
  };

  const title = isNew ? "New Service Item" : "Edit Service Item";

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center gap-2 mb-4 flex-wrap">
        <Link to="/admin/services" className="btn btn-sm btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Back
        </Link>
        <h1 className="h3 mb-0">{title}</h1>
      </div>

      {apiError && (
        <div className="alert alert-danger" role="alert">
          <i
            className="bi bi-exclamation-triangle-fill me-2"
            aria-hidden="true"
          />
          {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="row g-4">
          {/* ── Patient & Client ──────────────────────────────── */}
          <PatientClientPicker
            patients={patients}
            clients={clients}
            patientId={form.patient_id}
            clientId={form.client_id}
            onChange={({ patient_id, client_id }) => {
              setForm((f) => ({
                ...f,
                patient_id,
                client_id,
                // Clear visit selection when patient changes
                visit_id: f.patient_id !== patient_id ? "" : f.visit_id,
              }));
              if (errors.patient_id)
                setErrors((e) => ({ ...e, patient_id: undefined }));
            }}
            errors={errors}
            locked={!isNew}
          />

          {/* ── Service Details ───────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Service Details</div>
              <div className="card-body">
                <div className="row g-3">
                  {/* Service Name — catalog / manual toggle */}
                  <div className="col-12">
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
                        id="service_name"
                        name="service_name"
                        codeType="service"
                        label="Service Name"
                        required
                        placeholder="Search service catalog…"
                        maxLength={200}
                        value={form.service_name}
                        onChange={(text, entry) => {
                          setForm((f) => {
                            const updates = { ...f, service_name: text };
                            if (entry) {
                              // Auto-fill amount and tax from catalog entry
                              if (entry.amount != null) {
                                updates.unit_price = String(entry.amount);
                              }
                              if (entry.tax_rate != null) {
                                updates.tax_rate = String(entry.tax_rate);
                                updates.is_taxable = entry.tax_rate > 0;
                              }
                            }
                            return updates;
                          });
                          if (errors.service_name)
                            setErrors((e) => ({
                              ...e,
                              service_name: undefined,
                            }));
                        }}
                        error={errors.service_name}
                      />
                    ) : (
                      <div>
                        <label htmlFor="service_name" className="form-label">
                          Service Name{" "}
                          <span className="text-danger" aria-hidden="true">
                            *
                          </span>
                        </label>
                        <input
                          id="service_name"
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

                  {/* Location */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="location_id" className="form-label">
                      Location{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <select
                      id="location_id"
                      name="location_id"
                      className={`form-select${errors.location_id ? " is-invalid" : ""}`}
                      value={form.location_id}
                      onChange={handleChange}
                    >
                      <option value="">Select location…</option>
                      {locations.map((l) => (
                        <option key={l._id} value={l._id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                    {errors.location_id && (
                      <div className="invalid-feedback">
                        {errors.location_id}
                      </div>
                    )}
                  </div>

                  {/* Status */}
                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="status" className="form-label">
                      Status
                    </label>
                    <select
                      id="status"
                      name="status"
                      className="form-select"
                      value={form.status}
                      onChange={handleChange}
                    >
                      {STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Associated Visit */}
                  {patientVisits.length > 0 && (
                    <div className="col-sm-6 col-md-5">
                      <label htmlFor="visit_id" className="form-label">
                        Associated Visit
                      </label>
                      <select
                        id="visit_id"
                        name="visit_id"
                        className="form-select"
                        value={form.visit_id}
                        onChange={handleChange}
                      >
                        <option value="">— None —</option>
                        {patientVisits.map((v) => (
                          <option key={v._id} value={v._id}>
                            {new Date(v.visit_date).toLocaleDateString()}
                            {v.chief_complaint ? ` — ${v.chief_complaint}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── Billing ───────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Billing</div>
              <div className="card-body">
                <div className="row g-3">
                  {/* Quantity */}
                  <div className="col-sm-4 col-md-2">
                    <label htmlFor="quantity" className="form-label">
                      Quantity{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="quantity"
                      name="quantity"
                      type="number"
                      min="0.01"
                      step="0.01"
                      className={`form-control${errors.quantity ? " is-invalid" : ""}`}
                      value={form.quantity}
                      onChange={handleChange}
                    />
                    {errors.quantity && (
                      <div className="invalid-feedback">{errors.quantity}</div>
                    )}
                  </div>

                  {/* Unit Price */}
                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="unit_price" className="form-label">
                      Unit Price{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <div className="input-group">
                      <span className="input-group-text">$</span>
                      <input
                        id="unit_price"
                        name="unit_price"
                        type="number"
                        min="0"
                        step="0.01"
                        className={`form-control${errors.unit_price ? " is-invalid" : ""}`}
                        value={form.unit_price}
                        onChange={handleChange}
                        onBlur={handleCurrencyBlur}
                        placeholder="0.00"
                      />
                      {errors.unit_price && (
                        <div className="invalid-feedback">
                          {errors.unit_price}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Taxable toggle */}
                  <div className="col-sm-4 col-md-2 d-flex align-items-end pb-2">
                    <div className="form-check">
                      <input
                        id="is_taxable"
                        name="is_taxable"
                        type="checkbox"
                        className="form-check-input"
                        checked={form.is_taxable}
                        onChange={handleChange}
                      />
                      <label htmlFor="is_taxable" className="form-check-label">
                        Taxable
                      </label>
                    </div>
                  </div>

                  {/* Tax Rate — only shown when taxable */}
                  {form.is_taxable && (
                    <div className="col-sm-4 col-md-2">
                      <label htmlFor="tax_rate" className="form-label">
                        Tax Rate (%)
                      </label>
                      <input
                        id="tax_rate"
                        name="tax_rate"
                        type="number"
                        min="0"
                        max="100"
                        step="0.001"
                        className="form-control"
                        value={form.tax_rate}
                        onChange={handleChange}
                        placeholder="0.000"
                      />
                    </div>
                  )}

                  {/* Computed totals (read-only) */}
                  {(qty > 0 || price > 0) && (
                    <div className="col-12">
                      <div className="d-flex flex-wrap gap-3 mt-1">
                        <span className="text-muted small">
                          Subtotal:{" "}
                          <strong>
                            $
                            {(qty * price).toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </strong>
                        </span>
                        {form.is_taxable && (
                          <span className="text-muted small">
                            Tax:{" "}
                            <strong>
                              $
                              {taxAmount.toLocaleString("en-US", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </strong>
                          </span>
                        )}
                        <span className="small fw-semibold">
                          Total:{" "}
                          <strong className="text-success">
                            $
                            {totalAmount.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </strong>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── Notes ────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Notes</div>
              <div className="card-body">
                <textarea
                  id="notes"
                  name="notes"
                  rows={3}
                  className="form-control"
                  value={form.notes}
                  onChange={handleChange}
                  placeholder="Optional notes…"
                />
              </div>
            </div>
          </div>

          {/* ── Submit ────────────────────────────────────────── */}
          <div className="col-12 d-flex justify-content-between gap-2">
            <div>
              {!isNew && (
                <button
                  type="button"
                  className="btn btn-outline-danger"
                  onClick={handleDelete}
                  disabled={saving || deleting}
                >
                  {deleting ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm me-2"
                        aria-hidden="true"
                      />
                      Deleting…
                    </>
                  ) : (
                    "Delete"
                  )}
                </button>
              )}
            </div>
            <div className="d-flex gap-2">
              <Link
                to="/admin/services"
                className="btn btn-outline-secondary"
                tabIndex={saving ? -1 : 0}
              >
                Cancel
              </Link>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || deleting}
              >
                {saving ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      aria-hidden="true"
                    />
                    Saving…
                  </>
                ) : isNew ? (
                  "Record Service"
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* ── confirmation modal ────────────────────────────────── */}
      {confirm && (
        <ConfirmModal
          show={!!confirm}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
};

export default ServiceItemFormPage;

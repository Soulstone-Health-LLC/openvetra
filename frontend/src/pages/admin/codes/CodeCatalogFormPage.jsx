import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as codesApi from "../../../api/codes.js";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const CODE_TYPES = [
  { value: "diagnosis", label: "Diagnosis" },
  { value: "service", label: "Service" },
  { value: "vaccine", label: "Vaccine" },
  { value: "lab-test", label: "Lab Test" },
  { value: "medication", label: "Medication" },
];

const MED_ROUTE_OPTIONS = [
  { value: "oral", label: "Oral" },
  { value: "topical", label: "Topical" },
  { value: "injectable", label: "Injectable" },
  { value: "ophthalmic", label: "Ophthalmic" },
  { value: "otic", label: "Otic" },
  { value: "other", label: "Other" },
];

const EMPTY_FORM = {
  code_type: "",
  code: "",
  system: "",
  description: "",
  amount: "",
  tax_rate: "",
  effective_from: "",
  effective_to: "",
  vaccine_manufacturer: "",
  due_interval_days: "",
  default_dosage: "",
  default_frequency: "",
  default_route: "",
  default_quantity: "",
  default_duration_days: "",
  default_refills: "",
};

const toDateInput = (d) => (d ? new Date(d).toISOString().split("T")[0] : "");

// ─── main page ────────────────────────────────────────────────────────────────

const CodeCatalogFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await codesApi.getById(id);
        if (cancelled) return;
        const e = res.data;
        setForm({
          code_type: e.code_type ?? "",
          code: e.code ?? "",
          system: e.system ?? "",
          description: e.description ?? "",
          amount:
            e.amount !== undefined && e.amount !== null ? String(e.amount) : "",
          tax_rate:
            e.tax_rate !== undefined && e.tax_rate !== null
              ? String(e.tax_rate)
              : "",
          effective_from: toDateInput(e.effective_from),
          effective_to: toDateInput(e.effective_to),
          vaccine_manufacturer: e.vaccine_manufacturer ?? "",
          due_interval_days:
            e.due_interval_days !== undefined && e.due_interval_days !== null
              ? String(e.due_interval_days)
              : "",
          default_dosage: e.default_dosage ?? "",
          default_frequency: e.default_frequency ?? "",
          default_route: e.default_route ?? "",
          default_quantity: e.default_quantity ?? "",
          default_duration_days:
            e.default_duration_days !== undefined &&
            e.default_duration_days !== null
              ? String(e.default_duration_days)
              : "",
          default_refills:
            e.default_refills !== undefined && e.default_refills !== null
              ? String(e.default_refills)
              : "",
        });
      } catch {
        if (!cancelled) setApiError("Failed to load code.");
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
    if (!form.code_type) errs.code_type = "Code type is required.";
    if (!form.code.trim()) errs.code = "Code is required.";
    if (!form.description.trim()) errs.description = "Description is required.";
    if (form.amount !== "" && isNaN(parseFloat(form.amount)))
      errs.amount = "Amount must be a valid number.";
    if (form.amount !== "" && parseFloat(form.amount) < 0)
      errs.amount = "Amount cannot be negative.";
    if (form.tax_rate !== "" && isNaN(parseFloat(form.tax_rate)))
      errs.tax_rate = "Tax rate must be a valid number.";
    if (form.tax_rate !== "" && parseFloat(form.tax_rate) < 0)
      errs.tax_rate = "Tax rate cannot be negative.";
    if (
      form.effective_from &&
      form.effective_to &&
      form.effective_from > form.effective_to
    )
      errs.effective_to = "Effective to must be on or after effective from.";
    if (
      form.due_interval_days !== "" &&
      (isNaN(parseInt(form.due_interval_days, 10)) ||
        parseInt(form.due_interval_days, 10) < 1)
    )
      errs.due_interval_days =
        "Due interval must be a whole number of days (minimum 1).";
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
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
        code_type: form.code_type,
        code: form.code.trim(),
        description: form.description.trim(),
      };

      // Optional: system
      if (form.system.trim()) {
        payload.system = form.system.trim();
      } else if (!isNew) {
        payload.system = null;
      }

      // Optional: amount
      if (form.amount !== "") {
        payload.amount = parseFloat(form.amount);
      } else if (!isNew) {
        payload.amount = null;
      }

      // Optional: tax_rate — default 0
      payload.tax_rate = form.tax_rate !== "" ? parseFloat(form.tax_rate) : 0;

      // Optional: effective dates
      payload.effective_from = form.effective_from || null;
      payload.effective_to = form.effective_to || null;

      // Optional: vaccine defaults
      if (form.code_type === "vaccine") {
        payload.vaccine_manufacturer = form.vaccine_manufacturer.trim() || null;
        payload.due_interval_days =
          form.due_interval_days !== ""
            ? parseInt(form.due_interval_days, 10)
            : null;
      } else {
        payload.vaccine_manufacturer = null;
        payload.due_interval_days = null;
      }

      // Optional: medication defaults
      if (form.code_type === "medication") {
        payload.default_dosage = form.default_dosage.trim() || null;
        payload.default_frequency = form.default_frequency.trim() || null;
        payload.default_route = form.default_route || null;
        payload.default_quantity = form.default_quantity.trim() || null;
        payload.default_duration_days =
          form.default_duration_days !== ""
            ? parseInt(form.default_duration_days, 10)
            : null;
        payload.default_refills =
          form.default_refills !== ""
            ? parseInt(form.default_refills, 10)
            : null;
      } else {
        payload.default_dosage = null;
        payload.default_frequency = null;
        payload.default_route = null;
        payload.default_quantity = null;
        payload.default_duration_days = null;
        payload.default_refills = null;
      }

      if (isNew) {
        await codesApi.create(payload);
      } else {
        await codesApi.update(id, payload);
      }

      toast.success(isNew ? "Code created." : "Code saved.");
      navigate("/admin/codes");
    } catch (err) {
      setApiError(err?.response?.data?.message ?? "Failed to save code.");
      setSaving(false);
    }
  };

  const handleDelete = () => {
    setConfirm({
      title: "Delete Code",
      message: `Permanently delete "${form.code}"? This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setDeleting(true);
        try {
          await codesApi.remove(id);
          toast.success("Code deleted.");
          navigate("/admin/codes");
        } catch (err) {
          toast.error(err?.response?.data?.message ?? "Failed to delete code.");
          setDeleting(false);
        }
      },
    });
  };

  const title = isNew ? "Add Code" : "Edit Code";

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
        <Link to="/admin/codes" className="btn btn-sm btn-outline-secondary">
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
          {/* ── Code Details ──────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Code Details</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="code_type" className="form-label">
                      Code Type{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <select
                      id="code_type"
                      name="code_type"
                      className={`form-select${errors.code_type ? " is-invalid" : ""}`}
                      value={form.code_type}
                      onChange={handleChange}
                    >
                      <option value="">Select type…</option>
                      {CODE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    {errors.code_type && (
                      <div className="invalid-feedback">{errors.code_type}</div>
                    )}
                  </div>

                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="code" className="form-label">
                      Code{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="code"
                      name="code"
                      type="text"
                      className={`form-control${errors.code ? " is-invalid" : ""}`}
                      value={form.code}
                      onChange={handleChange}
                      maxLength={50}
                      placeholder="e.g. Z00.00"
                    />
                    {errors.code && (
                      <div className="invalid-feedback">{errors.code}</div>
                    )}
                  </div>

                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="system" className="form-label">
                      System
                    </label>
                    <input
                      id="system"
                      name="system"
                      type="text"
                      className="form-control"
                      value={form.system}
                      onChange={handleChange}
                      maxLength={50}
                      placeholder="e.g. ICD-10, VeNom, CPT"
                    />
                  </div>

                  <div className="col-12">
                    <label htmlFor="description" className="form-label">
                      Description{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      rows={3}
                      className={`form-control${errors.description ? " is-invalid" : ""}`}
                      value={form.description}
                      onChange={handleChange}
                      maxLength={500}
                    />
                    {errors.description && (
                      <div className="invalid-feedback">
                        {errors.description}
                      </div>
                    )}
                    <div className="form-text">
                      {form.description.length}/500 characters
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Vaccine Defaults ──────────────────────────────── */}
          {form.code_type === "vaccine" && (
            <div className="col-12">
              <div className="card">
                <div className="card-header fw-semibold">Vaccine Defaults</div>
                <div className="card-body">
                  <div className="row g-3">
                    <div className="col-sm-6 col-md-4">
                      <label
                        htmlFor="vaccine_manufacturer"
                        className="form-label"
                      >
                        Default Manufacturer
                      </label>
                      <input
                        id="vaccine_manufacturer"
                        name="vaccine_manufacturer"
                        type="text"
                        className="form-control"
                        value={form.vaccine_manufacturer}
                        onChange={handleChange}
                        maxLength={100}
                        placeholder="e.g. Merck Animal Health"
                      />
                    </div>

                    <div className="col-sm-6 col-md-3">
                      <label htmlFor="due_interval_days" className="form-label">
                        Due Interval (days)
                      </label>
                      <input
                        id="due_interval_days"
                        name="due_interval_days"
                        type="number"
                        min="1"
                        step="1"
                        className={`form-control${errors.due_interval_days ? " is-invalid" : ""}`}
                        value={form.due_interval_days}
                        onChange={handleChange}
                        placeholder="e.g. 365"
                      />
                      {errors.due_interval_days && (
                        <div className="invalid-feedback">
                          {errors.due_interval_days}
                        </div>
                      )}
                      <div className="form-text">
                        Common: 21 (3 wks) · 180 (6 mo) · 365 (annual) · 1095 (3
                        yr)
                      </div>
                    </div>
                  </div>
                  <p className="form-text mt-2 mb-0">
                    These values pre-populate the vaccination record when this
                    vaccine is selected.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ── Medication Defaults ───────────────────────────── */}
          {form.code_type === "medication" && (
            <div className="col-12">
              <div className="card">
                <div className="card-header fw-semibold">
                  Medication Defaults
                </div>
                <div className="card-body">
                  <div className="row g-3">
                    <div className="col-sm-6 col-md-4">
                      <label htmlFor="default_dosage" className="form-label">
                        Default Dosage
                      </label>
                      <input
                        id="default_dosage"
                        name="default_dosage"
                        type="text"
                        className="form-control"
                        value={form.default_dosage}
                        onChange={handleChange}
                        maxLength={100}
                        placeholder="e.g. 10 mg/kg"
                      />
                    </div>

                    <div className="col-sm-6 col-md-4">
                      <label htmlFor="default_frequency" className="form-label">
                        Default Frequency
                      </label>
                      <input
                        id="default_frequency"
                        name="default_frequency"
                        type="text"
                        className="form-control"
                        value={form.default_frequency}
                        onChange={handleChange}
                        maxLength={100}
                        placeholder="e.g. twice daily"
                      />
                    </div>

                    <div className="col-sm-6 col-md-4">
                      <label htmlFor="default_route" className="form-label">
                        Default Route
                      </label>
                      <select
                        id="default_route"
                        name="default_route"
                        className="form-select"
                        value={form.default_route}
                        onChange={handleChange}
                      >
                        <option value="">Select route…</option>
                        {MED_ROUTE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-sm-6 col-md-4">
                      <label htmlFor="default_quantity" className="form-label">
                        Default Quantity
                      </label>
                      <input
                        id="default_quantity"
                        name="default_quantity"
                        type="text"
                        className="form-control"
                        value={form.default_quantity}
                        onChange={handleChange}
                        maxLength={100}
                        placeholder="e.g. 30 tablets"
                      />
                    </div>

                    <div className="col-sm-6 col-md-3">
                      <label
                        htmlFor="default_duration_days"
                        className="form-label"
                      >
                        Default Duration (days)
                      </label>
                      <input
                        id="default_duration_days"
                        name="default_duration_days"
                        type="number"
                        min="1"
                        step="1"
                        className={`form-control${errors.default_duration_days ? " is-invalid" : ""}`}
                        value={form.default_duration_days}
                        onChange={handleChange}
                        placeholder="e.g. 14"
                      />
                      {errors.default_duration_days && (
                        <div className="invalid-feedback">
                          {errors.default_duration_days}
                        </div>
                      )}
                      <div className="form-text">
                        Used to auto-calculate end date.
                      </div>
                    </div>

                    <div className="col-sm-4 col-md-2">
                      <label htmlFor="default_refills" className="form-label">
                        Default Refills
                      </label>
                      <input
                        id="default_refills"
                        name="default_refills"
                        type="number"
                        min="0"
                        step="1"
                        className="form-control"
                        value={form.default_refills}
                        onChange={handleChange}
                        placeholder="0"
                      />
                    </div>
                  </div>
                  <p className="form-text mt-2 mb-0">
                    These values pre-populate the prescription form when this
                    medication is selected.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ── Effective Dates ───────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Effective Dates</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="effective_from" className="form-label">
                      Effective From
                    </label>
                    <input
                      id="effective_from"
                      name="effective_from"
                      type="date"
                      className="form-control"
                      value={form.effective_from}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="effective_to" className="form-label">
                      Effective To
                    </label>
                    <input
                      id="effective_to"
                      name="effective_to"
                      type="date"
                      className={`form-control${errors.effective_to ? " is-invalid" : ""}`}
                      value={form.effective_to}
                      onChange={handleChange}
                    />
                    {errors.effective_to && (
                      <div className="invalid-feedback">
                        {errors.effective_to}
                      </div>
                    )}
                  </div>
                </div>

                <p className="form-text mt-2 mb-0">
                  Leave blank if this code has no date restrictions.
                </p>
              </div>
            </div>
          </div>

          {/* ── Pricing & Availability ────────────────────────── */}
          {form.code_type !== "diagnosis" && (
            <div className="col-12">
              <div className="card">
                <div className="card-header fw-semibold">Pricing</div>
                <div className="card-body">
                  <div className="row g-3">
                    <div className="col-sm-6 col-md-3">
                      <label htmlFor="amount" className="form-label">
                        Default Amount
                      </label>
                      <div className="input-group">
                        <span className="input-group-text">$</span>
                        <input
                          id="amount"
                          name="amount"
                          type="number"
                          min="0"
                          step="0.01"
                          className={`form-control${errors.amount ? " is-invalid" : ""}`}
                          value={form.amount}
                          onChange={handleChange}
                          placeholder="0.00"
                        />
                        {errors.amount && (
                          <div className="invalid-feedback">
                            {errors.amount}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="col-sm-6 col-md-3">
                      <label htmlFor="tax_rate" className="form-label">
                        Tax Rate (%)
                      </label>
                      <div className="input-group">
                        <input
                          id="tax_rate"
                          name="tax_rate"
                          type="number"
                          min="0"
                          step="0.01"
                          className={`form-control${errors.tax_rate ? " is-invalid" : ""}`}
                          value={form.tax_rate}
                          onChange={handleChange}
                          placeholder="0"
                        />
                        <span className="input-group-text">%</span>
                        {errors.tax_rate && (
                          <div className="invalid-feedback">
                            {errors.tax_rate}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="form-text mt-2 mb-0">
                    Amount and tax rate are copied to service items when this
                    code is selected.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ── Submit ───────────────────────────────────────────── */}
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
              <Link to="/admin/codes" className="btn btn-outline-secondary">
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
                  "Add Code"
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {confirm && (
        <ConfirmModal
          show={!!confirm}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant ?? "danger"}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
};

export default CodeCatalogFormPage;

import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as clientsApi from "../../../api/clients.js";
import PhoneInput from "../../../components/common/PhoneInput.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  zip_code: "",
  notes: "",
};

// ─── main page ────────────────────────────────────────────────────────────────

const ClientFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await clientsApi.getById(id);
        if (cancelled) return;
        const c = res.data;
        setForm({
          first_name: c.first_name ?? "",
          last_name: c.last_name ?? "",
          email: c.email ?? "",
          phone: (c.phone ?? "").replace(/\D/g, "").slice(0, 10),
          address_line1: c.address_line1 ?? "",
          address_line2: c.address_line2 ?? "",
          city: c.city ?? "",
          state: c.state ?? "",
          zip_code: c.zip_code ?? "",
          notes: c.notes ?? "",
        });
      } catch {
        if (!cancelled) setApiError("Failed to load client.");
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
    if (!form.first_name.trim()) errs.first_name = "First name is required.";
    if (!form.last_name.trim()) errs.last_name = "Last name is required.";
    if (!form.email.trim()) errs.email = "Email is required.";
    if (!form.phone || form.phone.length < 10)
      errs.phone = "A valid 10-digit phone number is required.";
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
        ?.scrollIntoView?.({ behavior: "smooth", block: "center" });
      return;
    }
    setSaving(true);
    setApiError(null);
    try {
      const payload = { ...form };
      const optionalFields = [
        "address_line1",
        "address_line2",
        "city",
        "state",
        "zip_code",
        "notes",
      ];
      for (const field of optionalFields) {
        if (!payload[field]) {
          if (isNew) delete payload[field];
          else payload[field] = null;
        }
      }

      const result = isNew
        ? await clientsApi.create(payload)
        : await clientsApi.update(id, payload);

      toast.success(isNew ? "Client created." : "Client saved.");
      navigate(`/admin/clients/${result.data._id}`);
    } catch (err) {
      setApiError(err?.response?.data?.message ?? "Failed to save client.");
      setSaving(false);
    }
  };

  const backTo = isNew ? "/admin/clients" : `/admin/clients/${id}`;
  const title = isNew ? "Add Client" : "Edit Client";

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
        <Link to={backTo} className="btn btn-sm btn-outline-secondary">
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
          {/* ── Contact ─────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header">
                <h2 className="h6 mb-0">Contact Information</h2>
              </div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <label htmlFor="first_name" className="form-label">
                      First Name <span className="text-danger">*</span>
                    </label>
                    <input
                      id="first_name"
                      name="first_name"
                      type="text"
                      className={`form-control${errors.first_name ? " is-invalid" : ""}`}
                      value={form.first_name}
                      onChange={handleChange}
                      autoComplete="given-name"
                    />
                    {errors.first_name && (
                      <div className="invalid-feedback">
                        {errors.first_name}
                      </div>
                    )}
                  </div>
                  <div className="col-sm-6">
                    <label htmlFor="last_name" className="form-label">
                      Last Name <span className="text-danger">*</span>
                    </label>
                    <input
                      id="last_name"
                      name="last_name"
                      type="text"
                      className={`form-control${errors.last_name ? " is-invalid" : ""}`}
                      value={form.last_name}
                      onChange={handleChange}
                      autoComplete="family-name"
                    />
                    {errors.last_name && (
                      <div className="invalid-feedback">{errors.last_name}</div>
                    )}
                  </div>
                  <div className="col-sm-6">
                    <label htmlFor="email" className="form-label">
                      Email <span className="text-danger">*</span>
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      className={`form-control${errors.email ? " is-invalid" : ""}`}
                      value={form.email}
                      onChange={handleChange}
                      autoComplete="email"
                    />
                    {errors.email && (
                      <div className="invalid-feedback">{errors.email}</div>
                    )}
                  </div>
                  <div className="col-sm-6">
                    <label htmlFor="phone" className="form-label">
                      Phone <span className="text-danger">*</span>
                    </label>
                    <PhoneInput
                      id="phone"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      required
                      isInvalid={!!errors.phone}
                      errorMessage={errors.phone}
                      autoComplete="tel"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Address ─────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header">
                <h2 className="h6 mb-0">Address</h2>
              </div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-12">
                    <label htmlFor="address_line1" className="form-label">
                      Address Line 1
                    </label>
                    <input
                      id="address_line1"
                      name="address_line1"
                      type="text"
                      className="form-control"
                      value={form.address_line1}
                      onChange={handleChange}
                      autoComplete="address-line1"
                    />
                  </div>
                  <div className="col-12">
                    <label htmlFor="address_line2" className="form-label">
                      Address Line 2
                    </label>
                    <input
                      id="address_line2"
                      name="address_line2"
                      type="text"
                      className="form-control"
                      value={form.address_line2}
                      onChange={handleChange}
                      autoComplete="address-line2"
                    />
                  </div>
                  <div className="col-sm-5">
                    <label htmlFor="city" className="form-label">
                      City
                    </label>
                    <input
                      id="city"
                      name="city"
                      type="text"
                      className="form-control"
                      value={form.city}
                      onChange={handleChange}
                      autoComplete="address-level2"
                    />
                  </div>
                  <div className="col-sm-3">
                    <label htmlFor="state" className="form-label">
                      State
                    </label>
                    <input
                      id="state"
                      name="state"
                      type="text"
                      className="form-control"
                      value={form.state}
                      onChange={handleChange}
                      maxLength={2}
                      placeholder="e.g. TX"
                      autoComplete="address-level1"
                    />
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="zip_code" className="form-label">
                      ZIP Code
                    </label>
                    <input
                      id="zip_code"
                      name="zip_code"
                      type="text"
                      className="form-control"
                      value={form.zip_code}
                      onChange={handleChange}
                      autoComplete="postal-code"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Notes ───────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header">
                <h2 className="h6 mb-0">Notes</h2>
              </div>
              <div className="card-body">
                <textarea
                  id="notes"
                  name="notes"
                  className="form-control"
                  rows={4}
                  value={form.notes}
                  onChange={handleChange}
                />
              </div>
            </div>
          </div>

          {/* ── submit ──────────────────────────────────────────── */}
          <div className="col-12 d-flex justify-content-end gap-2">
            <Link to={backTo} className="btn btn-outline-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true"
                  />
                  Saving…
                </>
              ) : (
                "Save Client"
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default ClientFormPage;

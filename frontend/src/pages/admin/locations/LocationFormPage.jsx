import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as locationsApi from "../../../api/locations.js";
import PhoneInput from "../../../components/common/PhoneInput.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  name: "",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  zip_code: "",
  phone: "",
  email: "",
};

// ─── main page ────────────────────────────────────────────────────────────────

const LocationFormPage = () => {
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
        const res = await locationsApi.getById(id);
        if (cancelled) return;
        const l = res.data;
        setForm({
          name: l.name ?? "",
          address_line1: l.address_line1 ?? "",
          address_line2: l.address_line2 ?? "",
          city: l.city ?? "",
          state: l.state ?? "",
          zip_code: l.zip_code ?? "",
          phone: (l.phone ?? "").replace(/\D/g, "").slice(0, 10),
          email: l.email ?? "",
        });
      } catch {
        if (!cancelled) setApiError("Failed to load location.");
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
    if (!form.name.trim()) errs.name = "Name is required.";
    if (!form.address_line1.trim()) errs.address_line1 = "Address is required.";
    if (!form.city.trim()) errs.city = "City is required.";
    if (!form.state.trim()) errs.state = "State is required.";
    if (!form.zip_code.trim()) errs.zip_code = "ZIP code is required.";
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
      const payload = { ...form };
      // Optional fields — omit on create if blank; send null on edit to clear
      const optionalFields = ["address_line2", "phone", "email"];
      for (const field of optionalFields) {
        if (!payload[field]) {
          if (isNew) delete payload[field];
          else payload[field] = null;
        }
      }

      const result = isNew
        ? await locationsApi.create(payload)
        : await locationsApi.update(id, payload);

      toast.success(isNew ? "Location created." : "Location saved.");
      navigate("/admin/locations");
    } catch (err) {
      setApiError(err?.response?.data?.message ?? "Failed to save location.");
      setSaving(false);
    }
  };

  const title = isNew ? "Add Location" : "Edit Location";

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
        <Link
          to="/admin/locations"
          className="btn btn-sm btn-outline-secondary"
        >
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
          {/* ── Identity ─────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Location Identity</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-8 col-md-6">
                    <label htmlFor="name" className="form-label">
                      Name{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      className={`form-control${errors.name ? " is-invalid" : ""}`}
                      value={form.name}
                      onChange={handleChange}
                      maxLength={100}
                    />
                    {errors.name && (
                      <div className="invalid-feedback">{errors.name}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Address ──────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Address</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-12">
                    <label htmlFor="address_line1" className="form-label">
                      Address Line 1{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="address_line1"
                      name="address_line1"
                      type="text"
                      className={`form-control${errors.address_line1 ? " is-invalid" : ""}`}
                      value={form.address_line1}
                      onChange={handleChange}
                    />
                    {errors.address_line1 && (
                      <div className="invalid-feedback">
                        {errors.address_line1}
                      </div>
                    )}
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
                    />
                  </div>
                  <div className="col-sm-5">
                    <label htmlFor="city" className="form-label">
                      City{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="city"
                      name="city"
                      type="text"
                      className={`form-control${errors.city ? " is-invalid" : ""}`}
                      value={form.city}
                      onChange={handleChange}
                    />
                    {errors.city && (
                      <div className="invalid-feedback">{errors.city}</div>
                    )}
                  </div>
                  <div className="col-sm-3">
                    <label htmlFor="state" className="form-label">
                      State{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="state"
                      name="state"
                      type="text"
                      className={`form-control${errors.state ? " is-invalid" : ""}`}
                      value={form.state}
                      onChange={handleChange}
                      maxLength={2}
                      placeholder="e.g. TX"
                    />
                    {errors.state && (
                      <div className="invalid-feedback">{errors.state}</div>
                    )}
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="zip_code" className="form-label">
                      ZIP Code{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="zip_code"
                      name="zip_code"
                      type="text"
                      className={`form-control${errors.zip_code ? " is-invalid" : ""}`}
                      value={form.zip_code}
                      onChange={handleChange}
                    />
                    {errors.zip_code && (
                      <div className="invalid-feedback">{errors.zip_code}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Contact ──────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Contact</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <label htmlFor="phone" className="form-label">
                      Phone
                    </label>
                    <PhoneInput
                      id="phone"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      autoComplete="tel"
                    />
                  </div>
                  <div className="col-sm-6">
                    <label htmlFor="email" className="form-label">
                      Email
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      className="form-control"
                      value={form.email}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Submit ───────────────────────────────────────────── */}
          <div className="col-12 d-flex justify-content-end gap-2">
            <Link to="/admin/locations" className="btn btn-outline-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    aria-hidden="true"
                  />
                  Saving…
                </>
              ) : isNew ? (
                "Add Location"
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default LocationFormPage;

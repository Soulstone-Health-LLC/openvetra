import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import ClientPicker from "../../../components/common/ClientPicker.jsx";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";

// ─── constants ────────────────────────────────────────────────────────────────

const SPECIES_OPTIONS = [
  "canine",
  "feline",
  "avian",
  "exotic",
  "equine",
  "other",
];
const SEX_OPTIONS = ["male", "female", "unknown"];

const EMPTY_FORM = {
  name: "",
  species: "",
  breed: "",
  sex: "",
  is_altered: false,
  date_of_birth: "",
  approximate_age: "",
  color: "",
  microchip_number: "",
  primary_client_id: "",
  additional_client_ids: [],
  location_id: "",
  notes: "",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

// ─── main page ────────────────────────────────────────────────────────────────

const PatientFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState(EMPTY_FORM);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  // Photo state
  const [pendingPhoto, setPendingPhoto] = useState(null); // File — only used on create
  const [pendingPhotoPreview, setPendingPhotoPreview] = useState(null); // object URL
  const [existingPhotoUrl, setExistingPhotoUrl] = useState(null); // from DB on edit
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const calls = [clientsApi.getAll(), locationsApi.getAll()];
        if (!isNew) calls.push(patientsApi.getById(id));

        const results = await Promise.all(calls);
        if (cancelled) return;

        setClients(
          (results[0].data.data ?? []).filter((c) => c.is_active !== false),
        );
        setLocations(
          (results[1].data ?? []).filter((l) => l.is_active !== false),
        );

        if (!isNew) {
          const p = results[2].data;
          setExistingPhotoUrl(p.photo_url ?? null);
          setForm({
            name: p.name ?? "",
            species: p.species ?? "",
            breed: p.breed ?? "",
            sex: p.sex ?? "",
            is_altered: p.is_altered ?? false,
            date_of_birth: p.date_of_birth ? p.date_of_birth.split("T")[0] : "",
            approximate_age: p.approximate_age ?? "",
            color: p.color ?? "",
            microchip_number: p.microchip_number ?? "",
            primary_client_id: p.primary_client_id
              ? String(p.primary_client_id)
              : "",
            additional_client_ids: Array.isArray(p.additional_client_ids)
              ? p.additional_client_ids.map(String)
              : [],
            location_id: p.location_id ?? "",
            notes: p.notes ?? "",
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

  // ── photo helpers ──────────────────────────────────────────────────────

  const handlePhotoFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (photoInputRef.current) photoInputRef.current.value = "";
    if (!file) return;

    // Client-side validation
    if (!file.type.match(/^image\/(jpeg|png)$/)) {
      toast.error("Only JPEG and PNG files are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Photo must be smaller than 5 MB.");
      return;
    }

    if (isNew) {
      // On create: stage locally — will upload after patient is saved
      if (pendingPhotoPreview) URL.revokeObjectURL(pendingPhotoPreview);
      setPendingPhoto(file);
      setPendingPhotoPreview(URL.createObjectURL(file));
    } else {
      // On edit: upload immediately
      setPhotoUploading(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await patientsApi.uploadPhoto(id, fd);
        setExistingPhotoUrl(res.data.photo_url);
        toast.success("Photo updated.");
      } catch (err) {
        toast.error(err?.response?.data?.message ?? "Failed to upload photo.");
      } finally {
        setPhotoUploading(false);
      }
    }
  };

  const handleRemovePhoto = async () => {
    if (isNew) {
      if (pendingPhotoPreview) URL.revokeObjectURL(pendingPhotoPreview);
      setPendingPhoto(null);
      setPendingPhotoPreview(null);
      return;
    }
    // Edit mode: remove from server
    setPhotoUploading(true);
    try {
      await patientsApi.clearPhoto(id);
      setExistingPhotoUrl(null);
      toast.success("Photo removed.");
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to remove photo.");
    } finally {
      setPhotoUploading(false);
    }
  };

  // ── form logic ────────────────────────────────────────────────────────────

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = "Name is required.";
    if (!form.species) errs.species = "Species is required.";
    if (!form.primary_client_id)
      errs.primary_client_id = "Primary client is required.";
    return errs;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      // Scroll to the first invalid field so the user can see what's missing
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
      // Fields that are optional — on create omit them entirely if blank;
      // on edit send null so the backend clears the stored value.
      const optionalFields = [
        "breed",
        "date_of_birth",
        "approximate_age",
        "color",
        "microchip_number",
        "notes",
      ];
      for (const field of optionalFields) {
        if (!payload[field]) {
          if (isNew) delete payload[field];
          else payload[field] = null;
        }
      }
      // sex / location_id: omit when blank on both create and edit
      if (!payload.sex) delete payload.sex;
      if (!payload.location_id) delete payload.location_id;
      delete payload.client_id; // guard: never send old singular fields
      delete payload.client_ids;

      const result = isNew
        ? await patientsApi.create(payload)
        : await patientsApi.update(id, payload);

      // On create: upload photo if one was staged
      if (isNew && pendingPhoto) {
        try {
          const fd = new FormData();
          fd.append("file", pendingPhoto);
          const photoRes = await patientsApi.uploadPhoto(result.data._id, fd);
          setExistingPhotoUrl(photoRes.data.photo_url);
        } catch {
          // Non-fatal — patient was created; show a soft warning
          toast.warn("Patient created, but photo upload failed.");
        }
      }

      toast.success(isNew ? "Patient created." : "Patient saved.");
      navigate(`/admin/patients/${result.data._id}`);
    } catch (err) {
      setApiError(err?.response?.data?.message ?? "Failed to save patient.");
      setSaving(false);
    }
  };

  const backTo = isNew ? "/admin/patients" : `/admin/patients/${id}`;
  const title = isNew ? "Add Patient" : "Edit Patient";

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
          {/* ── Patient Identity ────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Patient Identity</div>
              <div className="card-body">
                <div className="row g-3">
                  {/* Name */}
                  <div className="col-sm-6 col-md-4">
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
                      maxLength={50}
                    />
                    {errors.name && (
                      <div className="invalid-feedback">{errors.name}</div>
                    )}
                  </div>

                  {/* Species */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="species" className="form-label">
                      Species{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <select
                      id="species"
                      name="species"
                      className={`form-select${errors.species ? " is-invalid" : ""}`}
                      value={form.species}
                      onChange={handleChange}
                    >
                      <option value="">Select species…</option>
                      {SPECIES_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {capitalize(s)}
                        </option>
                      ))}
                    </select>
                    {errors.species && (
                      <div className="invalid-feedback">{errors.species}</div>
                    )}
                  </div>

                  {/* Breed */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="breed" className="form-label">
                      Breed
                    </label>
                    <input
                      id="breed"
                      name="breed"
                      type="text"
                      className="form-control"
                      value={form.breed}
                      onChange={handleChange}
                      maxLength={100}
                    />
                  </div>

                  {/* Sex */}
                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="sex" className="form-label">
                      Sex
                    </label>
                    <select
                      id="sex"
                      name="sex"
                      className="form-select"
                      value={form.sex}
                      onChange={handleChange}
                    >
                      <option value="">Unknown</option>
                      {SEX_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {capitalize(s)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Is Altered */}
                  <div className="col-sm-4 col-md-3 d-flex align-items-end">
                    <div className="form-check mb-1">
                      <input
                        id="is_altered"
                        name="is_altered"
                        type="checkbox"
                        className="form-check-input"
                        checked={form.is_altered}
                        onChange={handleChange}
                      />
                      <label htmlFor="is_altered" className="form-check-label">
                        Altered (spayed / neutered)
                      </label>
                    </div>
                  </div>

                  {/* Date of Birth */}
                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="date_of_birth" className="form-label">
                      Date of Birth
                    </label>
                    <div className="input-group">
                      <input
                        id="date_of_birth"
                        name="date_of_birth"
                        type="date"
                        className="form-control"
                        value={form.date_of_birth}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            date_of_birth: e.target.value,
                            approximate_age: e.target.value
                              ? ""
                              : f.approximate_age,
                          }))
                        }
                      />
                      {form.date_of_birth && (
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            setForm((f) => ({ ...f, date_of_birth: "" }))
                          }
                          aria-label="Clear date of birth"
                        >
                          <i className="bi bi-x" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Approximate Age — only shown when no date of birth */}
                  <div
                    className="col-sm-4 col-md-3"
                    style={
                      form.date_of_birth ? { visibility: "hidden" } : undefined
                    }
                  >
                    <label htmlFor="approximate_age" className="form-label">
                      Approximate Age
                    </label>
                    <input
                      id="approximate_age"
                      name="approximate_age"
                      type="text"
                      className="form-control"
                      placeholder="e.g. 3 years"
                      value={form.approximate_age}
                      onChange={handleChange}
                      tabIndex={form.date_of_birth ? -1 : undefined}
                    />
                  </div>

                  {/* Color */}
                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="color" className="form-label">
                      Color
                    </label>
                    <input
                      id="color"
                      name="color"
                      type="text"
                      className="form-control"
                      value={form.color}
                      onChange={handleChange}
                      maxLength={100}
                    />
                  </div>

                  {/* Microchip */}
                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="microchip_number" className="form-label">
                      Microchip Number
                    </label>
                    <input
                      id="microchip_number"
                      name="microchip_number"
                      type="text"
                      className="form-control"
                      value={form.microchip_number}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Client ───────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Client</div>
              <div className="card-body">
                <div className="row g-3">
                  {/* Primary Client */}
                  <div className="col-sm-6">
                    <label htmlFor="primary_client_id" className="form-label">
                      Primary Client (Guarantor){" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <ClientPicker
                      inputId="primary_client_id"
                      clients={clients}
                      selected={
                        form.primary_client_id ? [form.primary_client_id] : []
                      }
                      onChange={(ids) =>
                        setForm((f) => ({
                          ...f,
                          primary_client_id: ids[0] ?? "",
                        }))
                      }
                      isInvalid={!!errors.primary_client_id}
                      single
                      placeholder="Search primary client…"
                    />
                    {errors.primary_client_id && (
                      <div className="invalid-feedback d-block">
                        {errors.primary_client_id}
                      </div>
                    )}
                  </div>

                  {/* Additional Clients */}
                  <div className="col-sm-6">
                    <label
                      htmlFor="additional_client_ids"
                      className="form-label"
                    >
                      Additional Clients
                    </label>
                    <ClientPicker
                      inputId="additional_client_ids"
                      clients={clients.filter(
                        (c) => c._id !== form.primary_client_id,
                      )}
                      selected={form.additional_client_ids}
                      onChange={(ids) =>
                        setForm((f) => ({ ...f, additional_client_ids: ids }))
                      }
                      placeholder="Search additional clients…"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Location ─────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Location</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <label htmlFor="location_id" className="form-label">
                      Primary Location
                    </label>
                    <select
                      id="location_id"
                      name="location_id"
                      className="form-select"
                      value={form.location_id}
                      onChange={handleChange}
                    >
                      <option value="">Not specified</option>
                      {locations.map((l) => (
                        <option key={l._id} value={l._id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Notes ────────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Notes</div>
              <div className="card-body">
                <label htmlFor="notes" className="form-label">
                  General Clinical Notes
                </label>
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

          {/* ── Photo ────────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Patient Photo</div>
              <div className="card-body">
                <div className="d-flex align-items-center gap-4 flex-wrap">
                  {/* Circle preview */}
                  <div
                    className="rounded-circle overflow-hidden d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{
                      width: 80,
                      height: 80,
                      background:
                        pendingPhotoPreview || existingPhotoUrl
                          ? "transparent"
                          : "rgba(98,89,202,0.45)",
                    }}
                    aria-hidden="true"
                  >
                    {pendingPhotoPreview || existingPhotoUrl ? (
                      <img
                        src={pendingPhotoPreview ?? existingPhotoUrl}
                        alt=""
                        style={{ width: 80, height: 80, objectFit: "cover" }}
                      />
                    ) : (
                      <i
                        className="bi bi-paw-fill text-white"
                        style={{ fontSize: "2rem" }}
                      />
                    )}
                  </div>

                  {/* Actions */}
                  <div className="d-flex gap-2 flex-wrap align-items-center">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={photoUploading}
                    >
                      {photoUploading ? (
                        <>
                          <span
                            className="spinner-border spinner-border-sm me-1"
                            aria-hidden="true"
                          />
                          Uploading…
                        </>
                      ) : pendingPhotoPreview || existingPhotoUrl ? (
                        <>
                          <i
                            className="bi bi-arrow-repeat me-1"
                            aria-hidden="true"
                          />
                          Change Photo
                        </>
                      ) : (
                        <>
                          <i className="bi bi-camera me-1" aria-hidden="true" />
                          Upload Photo
                        </>
                      )}
                    </button>
                    {(pendingPhotoPreview || existingPhotoUrl) && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={handleRemovePhoto}
                        disabled={photoUploading}
                      >
                        Remove
                      </button>
                    )}
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/png"
                      className="d-none"
                      onChange={handlePhotoFileChange}
                    />
                    <span className="text-muted small">
                      JPEG or PNG, max 5 MB
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Actions ──────────────────────────────────────────── */}
          <div className="col-12 d-flex justify-content-end gap-2">
            <Link to={backTo} className="btn btn-outline-secondary">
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
                "Add Patient"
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

export default PatientFormPage;

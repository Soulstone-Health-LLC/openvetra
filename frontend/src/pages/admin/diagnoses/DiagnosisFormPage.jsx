import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as diagnosesApi from "../../../api/diagnoses.js";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as visitsApi from "../../../api/visits.js";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";
import PatientClientPicker from "../../../components/common/PatientClientPicker.jsx";
import ProviderPicker from "../../../components/common/ProviderPicker.jsx";
import DateInput from "../../../components/common/DateInput.jsx";
import CodePicker from "../../../components/common/CodePicker.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const NATURE_OPTIONS = [
  { value: "", label: "— Select —" },
  { value: "acute", label: "Acute" },
  { value: "chronic", label: "Chronic" },
  { value: "self-limiting", label: "Self-limiting" },
];

const STATUS_OPTIONS = [
  { value: "working", label: "Working" },
  { value: "confirmed", label: "Confirmed" },
  { value: "resolved", label: "Resolved" },
  { value: "in error", label: "In Error" },
];

const EMPTY_FORM = {
  patient_id: "",
  client_id: "",
  visit_id: "",
  description: "",
  code: "",
  nature: "",
  status: "working",
  diagnosed_at: "",
  resolved_at: "",
  diagnosed_by: "",
  notes: "",
};

const toDateInput = (d) => (d ? new Date(d).toISOString().split("T")[0] : "");

// ─── main page ────────────────────────────────────────────────────────────────

const DiagnosisFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState(EMPTY_FORM);
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [visits, setVisits] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [descriptionMode, setDescriptionMode] = useState("catalog");

  // Visits filtered to the selected patient
  const patientVisits = visits.filter(
    (v) => String(v.patient_id) === form.patient_id,
  );

  // Only veterinarians may be diagnosing providers
  const vetPersons = persons.filter((p) => p.staff_role === "veterinarian");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const calls = [
          patientsApi.getAll(),
          clientsApi.getAll(),
          visitsApi.getAll(),
          usersApi.getAll(),
          personsApi.getAll(),
        ];
        if (!isNew) calls.push(diagnosesApi.getById(id));

        const results = await Promise.all(calls);
        if (cancelled) return;

        const rawPatients = results[0].data ?? [];
        setPatients(
          rawPatients.filter((p) => p.is_active !== false && !p.is_deceased),
        );
        setClients(
          (results[1].data ?? []).filter((c) => c.is_active !== false),
        );
        setVisits(results[2].data ?? []);
        setUsers(results[3].data ?? []);
        setPersons(results[4].data ?? []);

        if (!isNew) {
          const dx = results[5].data;
          const ownerPatient = rawPatients.find(
            (p) => String(p._id) === String(dx.patient_id),
          );
          setForm({
            patient_id: dx.patient_id ? String(dx.patient_id) : "",
            client_id: ownerPatient?.primary_client_id
              ? String(ownerPatient.primary_client_id)
              : "",
            visit_id: dx.visit_id ? String(dx.visit_id) : "",
            description: dx.description ?? "",
            code: dx.code ?? "",
            nature: dx.nature ?? "",
            status: dx.status ?? "working",
            diagnosed_at: toDateInput(dx.diagnosed_at),
            resolved_at: toDateInput(dx.resolved_at),
            diagnosed_by: dx.diagnosed_by ? String(dx.diagnosed_by) : "",
            notes: dx.notes ?? "",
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
    if (!form.description.trim()) errs.description = "Description is required.";
    if (!form.diagnosed_at) errs.diagnosed_at = "Diagnosed date is required.";
    if (
      form.status === "resolved" &&
      form.resolved_at &&
      form.diagnosed_at &&
      form.resolved_at < form.diagnosed_at
    ) {
      errs.resolved_at = "Resolved date cannot be before the diagnosed date.";
    }
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleDescriptionChange = (text, entry) => {
    setForm((f) => {
      const updates = { description: text };
      if (entry) {
        // Auto-fill code from catalog entry if not already set
        if (!f.code && entry.code) updates.code = entry.code;
      }
      return { ...f, ...updates };
    });
    if (errors.description)
      setErrors((prev) => ({ ...prev, description: undefined }));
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
        description: form.description.trim(),
        diagnosed_at: form.diagnosed_at,
        status: form.status,
      };

      payload.visit_id = form.visit_id || null;
      payload.code = form.code.trim() || null;
      payload.nature = form.nature || null;
      payload.diagnosed_by = form.diagnosed_by || null;
      payload.notes = form.notes.trim() || null;

      // Only send resolved_at when status is resolved
      if (form.status === "resolved") {
        payload.resolved_at = form.resolved_at || null;
      }

      if (isNew) {
        await diagnosesApi.create(payload);
      } else {
        await diagnosesApi.update(id, payload);
      }

      toast.success(isNew ? "Diagnosis created." : "Diagnosis saved.");
      navigate("/admin/diagnoses");
    } catch (err) {
      setApiError(err?.response?.data?.message ?? "Failed to save diagnosis.");
      setSaving(false);
    }
  };

  const title = isNew ? "New Diagnosis" : "Edit Diagnosis";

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
          to="/admin/diagnoses"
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

          {/* ── Diagnosis Details ─────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Diagnosis Details</div>
              <div className="card-body">
                <div className="row g-3">
                  {/* Description — catalog / manual toggle */}
                  <div className="col-12">
                    <div
                      className="btn-group btn-group-sm mb-3"
                      role="group"
                      aria-label="Diagnosis entry mode"
                    >
                      <button
                        type="button"
                        className={`btn ${descriptionMode === "catalog" ? "btn-secondary" : "btn-outline-secondary"}`}
                        onClick={() => setDescriptionMode("catalog")}
                      >
                        <i className="bi bi-search me-1" aria-hidden="true" />
                        Search Catalog
                      </button>
                      <button
                        type="button"
                        className={`btn ${descriptionMode === "manual" ? "btn-secondary" : "btn-outline-secondary"}`}
                        onClick={() => setDescriptionMode("manual")}
                      >
                        <i className="bi bi-pencil me-1" aria-hidden="true" />
                        Enter Manually
                      </button>
                    </div>

                    {descriptionMode === "catalog" ? (
                      <CodePicker
                        id="description"
                        name="description"
                        codeType="diagnosis"
                        label="Description"
                        required
                        placeholder="Search diagnosis catalog…"
                        maxLength={500}
                        value={form.description}
                        onChange={handleDescriptionChange}
                        error={errors.description}
                      />
                    ) : (
                      <div>
                        <label htmlFor="description" className="form-label">
                          Description{" "}
                          <span className="text-danger" aria-hidden="true">
                            *
                          </span>
                        </label>
                        <input
                          id="description"
                          name="description"
                          type="text"
                          className={`form-control${errors.description ? " is-invalid" : ""}`}
                          value={form.description}
                          onChange={handleChange}
                          maxLength={500}
                          placeholder="e.g. Canine parvovirus infection"
                        />
                        {errors.description && (
                          <div className="invalid-feedback">
                            {errors.description}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Code */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="code" className="form-label">
                      Code{" "}
                      <span className="text-muted small">(ICD-10 / VeNom)</span>
                    </label>
                    <input
                      id="code"
                      name="code"
                      type="text"
                      className="form-control"
                      value={form.code}
                      onChange={handleChange}
                      maxLength={50}
                      placeholder="e.g. B08.4"
                    />
                  </div>

                  {/* Nature */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="nature" className="form-label">
                      Nature
                    </label>
                    <select
                      id="nature"
                      name="nature"
                      className="form-select"
                      value={form.nature}
                      onChange={handleChange}
                    >
                      {NATURE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Status */}
                  <div className="col-sm-6 col-md-4">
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

                  {/* Diagnosed At */}
                  <div className="col-sm-6 col-md-4">
                    <DateInput
                      id="diagnosed_at"
                      name="diagnosed_at"
                      label="Diagnosed Date"
                      required
                      value={form.diagnosed_at}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "diagnosed_at", value: val },
                        })
                      }
                      error={errors.diagnosed_at}
                    />
                  </div>

                  {/* Resolved At — only shown when status = resolved */}
                  {form.status === "resolved" && (
                    <div className="col-sm-6 col-md-4">
                      <DateInput
                        id="resolved_at"
                        name="resolved_at"
                        label="Resolved Date"
                        value={form.resolved_at}
                        onChange={(val) =>
                          handleChange({
                            target: { name: "resolved_at", value: val },
                          })
                        }
                        error={errors.resolved_at}
                      />
                    </div>
                  )}

                  {/* Diagnosed By */}
                  <div className="col-sm-6 col-md-4">
                    <ProviderPicker
                      id="diagnosed_by"
                      label="Diagnosed By"
                      value={form.diagnosed_by}
                      onChange={(uid) =>
                        setForm((f) => ({ ...f, diagnosed_by: uid }))
                      }
                      users={users}
                      persons={vetPersons}
                    />
                  </div>

                  {/* Visit (optional) */}
                  {patientVisits.length > 0 && (
                    <div className="col-sm-6 col-md-4">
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
                            {v.reason ? ` — ${v.reason}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Notes */}
                  <div className="col-12">
                    <label htmlFor="notes" className="form-label">
                      Notes
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      className="form-control"
                      rows={3}
                      value={form.notes}
                      onChange={handleChange}
                      maxLength={2000}
                      placeholder="Optional clinical notes…"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── form actions ──────────────────────────────────── */}
          <div className="col-12 d-flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving && (
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                />
              )}
              {isNew ? "Create Diagnosis" : "Save Changes"}
            </button>
            <Link to="/admin/diagnoses" className="btn btn-outline-secondary">
              Cancel
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
};

export default DiagnosisFormPage;

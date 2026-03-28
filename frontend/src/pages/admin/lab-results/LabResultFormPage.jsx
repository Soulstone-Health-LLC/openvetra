import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as labResultsApi from "../../../api/labResults.js";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as visitsApi from "../../../api/visits.js";
import PatientClientPicker from "../../../components/common/PatientClientPicker.jsx";
import DateInput from "../../../components/common/DateInput.jsx";
import CodePicker from "../../../components/common/CodePicker.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "final", label: "Final" },
  { value: "corrected", label: "Corrected" },
  { value: "in error", label: "In Error" },
];

const EMPTY_FORM = {
  patient_id: "",
  client_id: "",
  location_id: "",
  visit_id: "",
  test_name: "",
  result_value: "",
  unit: "",
  reference_range: "",
  status: "pending",
  collected_at: "",
  resulted_at: "",
  notes: "",
};

const toDateInput = (d) => (d ? new Date(d).toISOString().split("T")[0] : "");

// ─── main page ────────────────────────────────────────────────────────────────

const LabResultFormPage = () => {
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
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [testNameMode, setTestNameMode] = useState("catalog");

  // Visits filtered to the selected patient
  const patientVisits = visits.filter(
    (v) => String(v.patient_id) === form.patient_id,
  );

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
        if (!isNew) calls.push(labResultsApi.getById(id));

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
          const lr = results[4].data;
          const ownerPatient = rawPatients.find(
            (p) => String(p._id) === String(lr.patient_id),
          );
          setForm({
            patient_id: lr.patient_id ? String(lr.patient_id) : "",
            client_id: ownerPatient?.primary_client_id
              ? String(ownerPatient.primary_client_id)
              : "",
            location_id: lr.location_id ? String(lr.location_id) : "",
            visit_id: lr.visit_id ? String(lr.visit_id) : "",
            test_name: lr.test_name ?? "",
            result_value: lr.result_value ?? "",
            unit: lr.unit ?? "",
            reference_range: lr.reference_range ?? "",
            status: lr.status ?? "pending",
            collected_at: toDateInput(lr.collected_at),
            resulted_at: toDateInput(lr.resulted_at),
            notes: lr.notes ?? "",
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
    if (!form.test_name.trim()) errs.test_name = "Test name is required.";
    if (!form.result_value.trim())
      errs.result_value = "Result value is required.";
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleTestNameChange = (text) => {
    setForm((f) => ({ ...f, test_name: text }));
    if (errors.test_name)
      setErrors((prev) => ({ ...prev, test_name: undefined }));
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
        test_name: form.test_name.trim(),
        result_value: form.result_value.trim(),
        status: form.status,
      };

      payload.visit_id = form.visit_id || null;
      payload.unit = form.unit.trim() || null;
      payload.reference_range = form.reference_range.trim() || null;
      payload.collected_at = form.collected_at || null;
      payload.resulted_at = form.resulted_at || null;
      payload.notes = form.notes.trim() || null;

      if (isNew) {
        await labResultsApi.create(payload);
      } else {
        await labResultsApi.update(id, payload);
      }

      toast.success(isNew ? "Lab result created." : "Lab result saved.");
      navigate("/admin/lab-results");
    } catch (err) {
      setApiError(err?.response?.data?.message ?? "Failed to save lab result.");
      setSaving(false);
    }
  };

  const title = isNew ? "New Lab Result" : "Edit Lab Result";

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
          to="/admin/lab-results"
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
                visit_id: f.patient_id !== patient_id ? "" : f.visit_id,
              }));
              if (errors.patient_id)
                setErrors((e) => ({ ...e, patient_id: undefined }));
            }}
            errors={errors}
            locked={!isNew}
          />

          {/* ── Lab Result Details ────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Lab Result Details</div>
              <div className="card-body">
                <div className="row g-3">
                  {/* Test Name */}
                  <div className="col-12">
                    <div
                      className="btn-group btn-group-sm mb-3"
                      role="group"
                      aria-label="Test name entry mode"
                    >
                      <button
                        type="button"
                        className={`btn ${testNameMode === "catalog" ? "btn-secondary" : "btn-outline-secondary"}`}
                        onClick={() => setTestNameMode("catalog")}
                      >
                        <i className="bi bi-search me-1" aria-hidden="true" />
                        Search Catalog
                      </button>
                      <button
                        type="button"
                        className={`btn ${testNameMode === "manual" ? "btn-secondary" : "btn-outline-secondary"}`}
                        onClick={() => setTestNameMode("manual")}
                      >
                        <i className="bi bi-pencil me-1" aria-hidden="true" />
                        Enter Manually
                      </button>
                    </div>

                    {testNameMode === "catalog" ? (
                      <CodePicker
                        id="test_name"
                        name="test_name"
                        codeType="lab-test"
                        label="Test Name"
                        required
                        placeholder="Search lab test catalog…"
                        maxLength={200}
                        value={form.test_name}
                        onChange={handleTestNameChange}
                        error={errors.test_name}
                      />
                    ) : (
                      <div>
                        <label htmlFor="test_name" className="form-label">
                          Test Name{" "}
                          <span className="text-danger" aria-hidden="true">
                            *
                          </span>
                        </label>
                        <input
                          id="test_name"
                          name="test_name"
                          type="text"
                          className={`form-control${errors.test_name ? " is-invalid" : ""}`}
                          value={form.test_name}
                          onChange={handleChange}
                          maxLength={200}
                          placeholder="e.g. Complete Blood Count"
                        />
                        {errors.test_name && (
                          <div className="invalid-feedback">
                            {errors.test_name}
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
                  <div className="col-sm-4 col-md-3">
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

                  {/* Result Value */}
                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="result_value" className="form-label">
                      Result Value{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="result_value"
                      name="result_value"
                      type="text"
                      className={`form-control${errors.result_value ? " is-invalid" : ""}`}
                      value={form.result_value}
                      onChange={handleChange}
                      placeholder="e.g. 5.2"
                    />
                    {errors.result_value && (
                      <div className="invalid-feedback">
                        {errors.result_value}
                      </div>
                    )}
                  </div>

                  {/* Unit */}
                  <div className="col-sm-4 col-md-2">
                    <label htmlFor="unit" className="form-label">
                      Unit
                    </label>
                    <input
                      id="unit"
                      name="unit"
                      type="text"
                      className="form-control"
                      value={form.unit}
                      onChange={handleChange}
                      placeholder="e.g. g/dL"
                    />
                  </div>

                  {/* Reference Range */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="reference_range" className="form-label">
                      Reference Range
                    </label>
                    <input
                      id="reference_range"
                      name="reference_range"
                      type="text"
                      className="form-control"
                      value={form.reference_range}
                      onChange={handleChange}
                      placeholder="e.g. 3.5–5.5"
                    />
                  </div>

                  {/* Collected At */}
                  <div className="col-sm-6 col-md-3">
                    <DateInput
                      id="collected_at"
                      name="collected_at"
                      label="Collected Date"
                      value={form.collected_at}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "collected_at", value: val },
                        })
                      }
                    />
                  </div>

                  {/* Resulted At */}
                  <div className="col-sm-6 col-md-3">
                    <DateInput
                      id="resulted_at"
                      name="resulted_at"
                      label="Resulted Date"
                      value={form.resulted_at}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "resulted_at", value: val },
                        })
                      }
                    />
                  </div>

                  {/* Associated Visit (optional, shown when patient has visits) */}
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
                            {v.chief_complaint ? ` — ${v.chief_complaint}` : ""}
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
              {isNew ? "Create Lab Result" : "Save Changes"}
            </button>
            <Link to="/admin/lab-results" className="btn btn-outline-secondary">
              Cancel
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
};

export default LabResultFormPage;

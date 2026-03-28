import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as prescriptionsApi from "../../../api/prescriptions.js";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";
import PatientClientPicker from "../../../components/common/PatientClientPicker.jsx";
import ProviderPicker from "../../../components/common/ProviderPicker.jsx";
import DateInput from "../../../components/common/DateInput.jsx";
import CodePicker from "../../../components/common/CodePicker.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const ROUTE_OPTIONS = [
  { value: "oral", label: "Oral" },
  { value: "topical", label: "Topical" },
  { value: "injectable", label: "Injectable" },
  { value: "ophthalmic", label: "Ophthalmic" },
  { value: "otic", label: "Otic" },
  { value: "other", label: "Other" },
];

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "discontinued", label: "Discontinued" },
  { value: "in error", label: "In Error" },
];

const EMPTY_FORM = {
  patient_id: "",
  client_id: "",
  location_id: "",
  medication_name: "",
  dosage: "",
  frequency: "",
  route: "",
  quantity: "",
  refills: 0,
  start_date: "",
  end_date: "",
  prescribed_by: "",
  notes: "",
  status: "active",
};

const toDateInput = (d) => (d ? new Date(d).toISOString().split("T")[0] : "");

// ─── main page ────────────────────────────────────────────────────────────────

const PrescriptionFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState(EMPTY_FORM);
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [medicationMode, setMedicationMode] = useState("catalog");

  // Only veterinarians may be selected as prescribers
  const vetPersons = persons.filter((p) => p.staff_role === "veterinarian");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const calls = [
          patientsApi.getAll(),
          locationsApi.getAll(),
          personsApi.getAll(),
          clientsApi.getAll(),
          usersApi.getAll(),
        ];
        if (!isNew) calls.push(prescriptionsApi.getById(id));

        const results = await Promise.all(calls);
        if (cancelled) return;

        const rawPatients = results[0].data ?? [];
        setPatients(
          rawPatients.filter((p) => p.is_active !== false && !p.is_deceased),
        );
        setLocations(
          (results[1].data ?? []).filter((l) => l.is_active !== false),
        );
        setPersons(results[2].data ?? []);
        setClients(
          (results[3].data ?? []).filter((c) => c.is_active !== false),
        );
        setUsers(results[4].data ?? []);

        if (!isNew) {
          const rx = results[5].data;
          const ownerPatient = rawPatients.find(
            (p) => String(p._id) === String(rx.patient_id),
          );
          setForm({
            patient_id: rx.patient_id ? String(rx.patient_id) : "",
            client_id: ownerPatient?.primary_client_id
              ? String(ownerPatient.primary_client_id)
              : "",
            location_id: rx.location_id ? String(rx.location_id) : "",
            medication_name: rx.medication_name ?? "",
            dosage: rx.dosage ?? "",
            frequency: rx.frequency ?? "",
            route: rx.route ?? "",
            quantity: rx.quantity ?? "",
            refills: rx.refills ?? 0,
            start_date: toDateInput(rx.start_date),
            end_date: toDateInput(rx.end_date),
            prescribed_by: rx.prescribed_by ? String(rx.prescribed_by) : "",
            notes: rx.notes ?? "",
            status: rx.status ?? "active",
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
    if (!form.medication_name.trim())
      errs.medication_name = "Medication name is required.";
    if (!form.dosage.trim()) errs.dosage = "Dosage is required.";
    if (!form.frequency.trim()) errs.frequency = "Frequency is required.";
    if (!form.quantity.trim()) errs.quantity = "Quantity is required.";
    if (!form.start_date) errs.start_date = "Start date is required.";
    if (form.end_date && form.start_date && form.end_date < form.start_date)
      errs.end_date = "End date cannot be before the start date.";
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleMedicationChange = (text, entry) => {
    setForm((f) => {
      const updates = { medication_name: text };
      if (entry) {
        if (!f.dosage && entry.default_dosage)
          updates.dosage = entry.default_dosage;
        if (!f.frequency && entry.default_frequency)
          updates.frequency = entry.default_frequency;
        if (!f.route && entry.default_route)
          updates.route = entry.default_route;
        if (!f.quantity && entry.default_quantity)
          updates.quantity = entry.default_quantity;
        if (f.refills === 0 && entry.default_refills != null)
          updates.refills = entry.default_refills;
        if (!f.end_date && f.start_date && entry.default_duration_days) {
          const end = new Date(f.start_date);
          end.setDate(end.getDate() + entry.default_duration_days);
          updates.end_date = end.toISOString().split("T")[0];
        }
      }
      return { ...f, ...updates };
    });
    if (errors.medication_name)
      setErrors((prev) => ({ ...prev, medication_name: undefined }));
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
        medication_name: form.medication_name.trim(),
        dosage: form.dosage.trim(),
        frequency: form.frequency.trim(),
        quantity: form.quantity.trim(),
        refills: Number(form.refills) || 0,
        start_date: form.start_date,
      };

      payload.route = form.route || null;
      payload.end_date = form.end_date || null;
      payload.prescribed_by = form.prescribed_by || null;
      payload.notes = form.notes.trim() || null;

      if (!isNew) payload.status = form.status;

      if (isNew) {
        await prescriptionsApi.create(payload);
      } else {
        await prescriptionsApi.update(id, payload);
      }

      toast.success(isNew ? "Prescription created." : "Prescription saved.");
      navigate("/admin/prescriptions");
    } catch (err) {
      setApiError(
        err?.response?.data?.message ?? "Failed to save prescription.",
      );
      setSaving(false);
    }
  };

  const title = isNew ? "New Prescription" : "Edit Prescription";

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
          to="/admin/prescriptions"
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
              setForm((f) => ({ ...f, patient_id, client_id }));
              if (errors.patient_id)
                setErrors((e) => ({ ...e, patient_id: undefined }));
            }}
            errors={errors}
            locked={!isNew}
          />

          {/* ── Prescription Details ──────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">
                Prescription Details
              </div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-12">
                    {/* mode toggle */}
                    <div
                      className="btn-group btn-group-sm mb-3"
                      role="group"
                      aria-label="Medication entry mode"
                    >
                      <button
                        type="button"
                        className={`btn ${medicationMode === "catalog" ? "btn-secondary" : "btn-outline-secondary"}`}
                        onClick={() => setMedicationMode("catalog")}
                      >
                        <i className="bi bi-search me-1" aria-hidden="true" />
                        Search Catalog
                      </button>
                      <button
                        type="button"
                        className={`btn ${medicationMode === "manual" ? "btn-secondary" : "btn-outline-secondary"}`}
                        onClick={() => setMedicationMode("manual")}
                      >
                        <i className="bi bi-pencil me-1" aria-hidden="true" />
                        Enter Manually
                      </button>
                    </div>

                    {medicationMode === "catalog" ? (
                      <CodePicker
                        id="medication_name"
                        name="medication_name"
                        codeType="medication"
                        label="Medication Name"
                        required
                        placeholder="Search medication catalog…"
                        maxLength={200}
                        value={form.medication_name}
                        onChange={handleMedicationChange}
                        error={errors.medication_name}
                      />
                    ) : (
                      <div>
                        <label htmlFor="medication_name" className="form-label">
                          Medication Name{" "}
                          <span className="text-danger" aria-hidden="true">
                            *
                          </span>
                        </label>
                        <input
                          id="medication_name"
                          name="medication_name"
                          type="text"
                          className={`form-control${errors.medication_name ? " is-invalid" : ""}`}
                          value={form.medication_name}
                          onChange={handleChange}
                          maxLength={200}
                          placeholder="e.g. Amoxicillin 250 mg"
                        />
                        {errors.medication_name && (
                          <div className="invalid-feedback">
                            {errors.medication_name}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="dosage" className="form-label">
                      Dosage{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="dosage"
                      name="dosage"
                      type="text"
                      className={`form-control${errors.dosage ? " is-invalid" : ""}`}
                      value={form.dosage}
                      onChange={handleChange}
                      placeholder="e.g. 10 mg/kg"
                    />
                    {errors.dosage && (
                      <div className="invalid-feedback">{errors.dosage}</div>
                    )}
                  </div>

                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="frequency" className="form-label">
                      Frequency{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="frequency"
                      name="frequency"
                      type="text"
                      className={`form-control${errors.frequency ? " is-invalid" : ""}`}
                      value={form.frequency}
                      onChange={handleChange}
                      placeholder="e.g. twice daily"
                    />
                    {errors.frequency && (
                      <div className="invalid-feedback">{errors.frequency}</div>
                    )}
                  </div>

                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="route" className="form-label">
                      Route
                    </label>
                    <select
                      id="route"
                      name="route"
                      className="form-select"
                      value={form.route}
                      onChange={handleChange}
                    >
                      <option value="">Select route…</option>
                      {ROUTE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="quantity" className="form-label">
                      Quantity{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="quantity"
                      name="quantity"
                      type="text"
                      className={`form-control${errors.quantity ? " is-invalid" : ""}`}
                      value={form.quantity}
                      onChange={handleChange}
                      placeholder="e.g. 30 tablets"
                    />
                    {errors.quantity && (
                      <div className="invalid-feedback">{errors.quantity}</div>
                    )}
                  </div>

                  <div className="col-sm-4 col-md-2">
                    <label htmlFor="refills" className="form-label">
                      Refills
                    </label>
                    <input
                      id="refills"
                      name="refills"
                      type="number"
                      min="0"
                      className="form-control"
                      value={form.refills}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="col-sm-6 col-md-3">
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
                </div>
              </div>
            </div>
          </div>

          {/* ── Schedule & Prescriber ─────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">
                Schedule & Prescriber
              </div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6 col-md-3">
                    <DateInput
                      id="start_date"
                      name="start_date"
                      label="Start Date"
                      required
                      value={form.start_date}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "start_date", value: val },
                        })
                      }
                      error={errors.start_date}
                    />
                  </div>

                  <div className="col-sm-6 col-md-3">
                    <DateInput
                      id="end_date"
                      name="end_date"
                      label="End Date"
                      value={form.end_date}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "end_date", value: val },
                        })
                      }
                      error={errors.end_date}
                    />
                  </div>

                  <div className="col-sm-6 col-md-4">
                    <ProviderPicker
                      id="prescribed_by"
                      label="Prescribed By"
                      value={form.prescribed_by}
                      onChange={(uid) =>
                        setForm((f) => ({ ...f, prescribed_by: uid }))
                      }
                      users={users}
                      persons={vetPersons}
                    />
                  </div>

                  {!isNew && (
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
                  )}

                  <div className="col-12">
                    <label htmlFor="notes" className="form-label">
                      Notes
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      rows={3}
                      className="form-control"
                      value={form.notes}
                      onChange={handleChange}
                      placeholder="Instructions or clinical rationale…"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Submit ────────────────────────────────────────── */}
          <div className="col-12 d-flex justify-content-end gap-2">
            <Link
              to="/admin/prescriptions"
              className="btn btn-outline-secondary"
              tabIndex={saving ? -1 : 0}
            >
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
                "Create Prescription"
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

export default PrescriptionFormPage;

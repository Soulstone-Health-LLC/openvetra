import { useState, useEffect } from "react";
import {
  useParams,
  useNavigate,
  Link,
  useSearchParams,
} from "react-router-dom";
import { toast } from "react-toastify";
import * as appointmentsApi from "../../../api/appointments.js";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import PatientClientPicker from "../../../components/common/PatientClientPicker.jsx";
import ProviderPicker from "../../../components/common/ProviderPicker.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  patient_id: "",
  client_id: "",
  location_id: "",
  provider_id: "",
  scheduled_at: "",
  duration_minutes: 30,
  appointment_type: "",
  status: "scheduled",
  reason: "",
  notes: "",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const toInputDateTime = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// ─── main page ────────────────────────────────────────────────────────────────

const AppointmentFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNew = !id;
  const prefillDate = searchParams.get("date"); // "YYYY-MM-DD"
  const prefillTime = searchParams.get("time"); // "HH:MM"

  // ── reference data ────────────────────────────────────────────────────────
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);
  const [refLoading, setRefLoading] = useState(true);

  // ── form state ────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    scheduled_at: prefillDate ? `${prefillDate}T${prefillTime ?? "09:00"}` : "",
  });
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  // ── load reference data ───────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [patientRes, clientRes, locationRes, userRes, personRes] =
          await Promise.all([
            patientsApi.getAll({ limit: 2000 }),
            clientsApi.getAll({ limit: 2000 }),
            locationsApi.getAll(),
            usersApi.getAll(),
            personsApi.getAll(),
          ]);
        if (cancelled) return;
        setPatients(patientRes.data.data ?? []);
        setClients(clientRes.data.data ?? []);
        setLocations(locationRes.data ?? []);
        setUsers(userRes.data ?? []);
        setPersons(personRes.data ?? []);
      } catch {
        if (!cancelled) setApiError("Failed to load form data.");
      } finally {
        if (!cancelled) setRefLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── load appointment (edit mode) ──────────────────────────────────────────
  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await appointmentsApi.getById(id);
        if (cancelled) return;
        const a = res.data;
        setForm({
          patient_id: a.patient_id ?? "",
          client_id: a.client_id ?? "",
          location_id: a.location_id ?? "",
          provider_id: a.provider_id ?? "",
          scheduled_at: toInputDateTime(a.scheduled_at),
          duration_minutes: a.duration_minutes ?? 30,
          appointment_type: a.appointment_type ?? "",
          status: a.status ?? "scheduled",
          reason: a.reason ?? "",
          notes: a.notes ?? "",
        });
      } catch {
        if (!cancelled) setApiError("Failed to load appointment.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  // ── derived lists ─────────────────────────────────────────────────────────
  const activeLocations = locations.filter((l) => l.is_active !== false);

  // ── form logic ────────────────────────────────────────────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validate = () => {
    const errs = {};
    if (!form.patient_id) errs.patient_id = "Patient is required.";
    if (!form.client_id) errs.client_id = "Client is required.";
    if (!form.location_id) errs.location_id = "Location is required.";
    if (!form.provider_id) errs.provider_id = "Provider is required.";
    if (!form.scheduled_at) errs.scheduled_at = "Date and time are required.";
    return errs;
  };

  const handleDelete = () => {
    setConfirm({
      title: "Delete Appointment",
      message:
        "Are you sure you want to permanently delete this appointment? This cannot be undone.",
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        setDeleting(true);
        setConfirm(null);
        try {
          await appointmentsApi.remove(id);
          toast.success("Appointment deleted.");
          navigate("/admin/appointments");
        } catch (err) {
          setApiError(
            err?.response?.data?.message ?? "Failed to delete appointment.",
          );
          setDeleting(false);
        }
      },
    });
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
        ...form,
        duration_minutes: Number(form.duration_minutes) || 30,
        // datetime-local input gives a no-timezone string; the browser treats it
        // as local time, so converting via Date → toISOString() yields correct UTC.
        scheduled_at: new Date(form.scheduled_at).toISOString(),
      };
      // Optional fields
      const optionalFields = ["appointment_type", "reason", "notes"];
      for (const field of optionalFields) {
        if (!payload[field]) {
          if (isNew) delete payload[field];
          else payload[field] = null;
        }
      }
      // Status is set by default on create; only include on edit
      if (isNew) delete payload.status;

      if (isNew) {
        await appointmentsApi.create(payload);
      } else {
        await appointmentsApi.update(id, payload);
      }
      toast.success(isNew ? "Appointment created." : "Appointment saved.");
      navigate("/admin/appointments");
    } catch (err) {
      setApiError(
        err?.response?.data?.message ?? "Failed to save appointment.",
      );
      setSaving(false);
    }
  };

  const title = isNew ? "Schedule Appointment" : "Edit Appointment";

  if (loading || refLoading) {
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
          to="/admin/appointments"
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
              setErrors((e) => ({
                ...e,
                patient_id: undefined,
                client_id: undefined,
              }));
            }}
            errors={errors}
            locked={!isNew}
          />

          {/* ── Scheduling ────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Scheduling</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="scheduled_at" className="form-label">
                      Date & Time{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="scheduled_at"
                      name="scheduled_at"
                      type="datetime-local"
                      className={`form-control${errors.scheduled_at ? " is-invalid" : ""}`}
                      value={form.scheduled_at}
                      onChange={handleChange}
                    />
                    {errors.scheduled_at && (
                      <div className="invalid-feedback">
                        {errors.scheduled_at}
                      </div>
                    )}
                  </div>
                  <div className="col-6 col-md-2">
                    <label htmlFor="duration_minutes" className="form-label">
                      Duration (min)
                    </label>
                    <input
                      id="duration_minutes"
                      name="duration_minutes"
                      type="number"
                      className="form-control"
                      value={form.duration_minutes}
                      onChange={handleChange}
                      min={5}
                      max={480}
                      step={5}
                    />
                  </div>
                  <div className="col-sm-6 col-md-6">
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
                      {activeLocations.map((l) => (
                        <option key={l._id} value={l._id}>
                          {l.name}
                          {l.city ? ` — ${l.city}` : ""}
                        </option>
                      ))}
                    </select>
                    {errors.location_id && (
                      <div className="invalid-feedback">
                        {errors.location_id}
                      </div>
                    )}
                  </div>
                  <div className="col-sm-6">
                    <ProviderPicker
                      value={form.provider_id}
                      onChange={(uid) => {
                        setForm((f) => ({ ...f, provider_id: uid }));
                        if (uid)
                          setErrors((e) => ({ ...e, provider_id: undefined }));
                      }}
                      users={users}
                      persons={persons}
                      required
                      error={errors.provider_id}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Details ───────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Details</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <label htmlFor="appointment_type" className="form-label">
                      Type
                    </label>
                    <select
                      id="appointment_type"
                      name="appointment_type"
                      className="form-select"
                      value={form.appointment_type}
                      onChange={handleChange}
                    >
                      <option value="">Select type…</option>
                      <option value="wellness">Wellness</option>
                      <option value="sick">Sick</option>
                      <option value="surgery">Surgery</option>
                      <option value="dental">Dental</option>
                      <option value="follow-up">Follow-up</option>
                      <option value="vaccine">Vaccine</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  {!isNew && (
                    <div className="col-sm-6">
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
                        <option value="scheduled">Scheduled</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="checked-in">Checked In</option>
                        <option value="being-seen">Being Seen</option>
                        <option value="checked-out">Checked Out</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="no-show">No Show</option>
                      </select>
                    </div>
                  )}
                  <div className="col-12">
                    <label htmlFor="reason" className="form-label">
                      Reason / Chief Complaint
                    </label>
                    <input
                      id="reason"
                      name="reason"
                      type="text"
                      className="form-control"
                      value={form.reason}
                      onChange={handleChange}
                      maxLength={500}
                      placeholder="e.g. Annual checkup, vomiting for 2 days…"
                    />
                  </div>
                  <div className="col-12">
                    <label htmlFor="notes" className="form-label">
                      Internal Notes
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      className="form-control"
                      rows={3}
                      value={form.notes}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Submit ────────────────────────────────────────── */}
          <div className="col-12 d-flex justify-content-end gap-2">
            {!isNew && (
              <button
                type="button"
                className="btn btn-outline-danger me-auto"
                onClick={handleDelete}
                disabled={deleting || saving}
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
                  <>
                    <i className="bi bi-trash me-1" aria-hidden="true" />
                    Delete
                  </>
                )}
              </button>
            )}
            <Link
              to="/admin/appointments"
              className="btn btn-outline-secondary"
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
                "Schedule Appointment"
              ) : (
                "Save Changes"
              )}
            </button>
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

export default AppointmentFormPage;

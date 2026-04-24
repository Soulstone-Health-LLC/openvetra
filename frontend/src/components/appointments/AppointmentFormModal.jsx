import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as appointmentsApi from "../../api/appointments.js";
import * as patientsApi from "../../api/patients.js";
import * as clientsApi from "../../api/clients.js";
import * as locationsApi from "../../api/locations.js";
import * as usersApi from "../../api/users.js";
import * as personsApi from "../../api/persons.js";
import ConfirmModal from "../common/ConfirmModal.jsx";
import PatientClientPicker from "../common/PatientClientPicker.jsx";
import ProviderPicker from "../common/ProviderPicker.jsx";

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

/**
 * AppointmentFormModal
 *
 * A Bootstrap modal for creating and editing appointments.
 * Loads its own reference data internally.
 *
 * Props:
 *   show            — boolean
 *   onClose         — () => void — called when dismissed without saving
 *   onSaved         — (appointment) => void — called with the saved appointment document
 *   onDeleted       — (appointmentId) => void — called after a successful delete
 *   appointmentId   — string | null — null for create mode, ID for edit mode
 *   defaultDate     — string "YYYY-MM-DD" — pre-fills date in create mode
 *   defaultTime     — string "HH:MM" — pre-fills time in create mode
 *   defaultPatientId — string | null — pre-fills patient in create mode
 */
const AppointmentFormModal = ({
  show,
  onClose,
  onSaved,
  onDeleted,
  appointmentId = null,
  defaultDate = null,
  defaultTime = null,
  defaultPatientId = null,
}) => {
  const isNew = !appointmentId;

  const modalRef = useRef(null);
  const bsModalRef = useRef(null);

  // ── reference data ──────────────────────────────────────────────────────────
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);
  const [refLoading, setRefLoading] = useState(true);

  // ── form state ──────────────────────────────────────────────────────────────
  const getInitialScheduledAt = () => {
    if (!defaultDate) return "";
    return `${defaultDate}T${defaultTime ?? "09:00"}`;
  };

  const [form, setForm] = useState({
    ...EMPTY_FORM,
    scheduled_at: getInitialScheduledAt(),
  });
  const [apptLoading, setApptLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const activeLocations = locations.filter((l) => l.is_active !== false);

  // ── load reference data once on mount ───────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      patientsApi.getAll({ limit: 2000 }),
      clientsApi.getAll({ limit: 2000 }),
      locationsApi.getAll(),
      usersApi.getAll(),
      personsApi.getAll(),
    ])
      .then(([patRes, cliRes, locRes, userRes, perRes]) => {
        if (cancelled) return;
        setPatients(patRes.data.data ?? []);
        setClients(cliRes.data.data ?? []);
        setLocations(locRes.data ?? []);
        setUsers(userRes.data ?? []);
        setPersons(perRes.data ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRefLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // ── initialise Bootstrap modal once ─────────────────────────────────────────
  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── patch client_id once patients load if defaultPatientId was pre-filled ────
  useEffect(() => {
    if (
      !show ||
      !isNew ||
      !defaultPatientId ||
      form.client_id ||
      patients.length === 0
    )
      return;
    const p = patients.find((pt) => pt._id === defaultPatientId);
    if (p?.primary_client_id) {
      setForm((f) => ({ ...f, client_id: String(p.primary_client_id) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patients]);

  // ── show / hide + load appointment in edit mode ──────────────────────────────
  useEffect(() => {
    if (!bsModalRef.current) return;
    if (show) {
      setErrors({});
      setApiError(null);
      if (isNew) {
        const defaultPatient = defaultPatientId
          ? patients.find((p) => p._id === defaultPatientId)
          : null;
        setForm({
          ...EMPTY_FORM,
          scheduled_at: getInitialScheduledAt(),
          patient_id: defaultPatientId ?? "",
          client_id: String(defaultPatient?.primary_client_id ?? ""),
        });
      } else {
        setApptLoading(true);
        setForm({ ...EMPTY_FORM });
        appointmentsApi
          .getById(appointmentId)
          .then((res) => {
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
          })
          .catch(() => setApiError("Failed to load appointment."))
          .finally(() => setApptLoading(false));
      }
      bsModalRef.current.show();
    } else {
      bsModalRef.current.hide();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, appointmentId]);

  // ── form helpers ─────────────────────────────────────────────────────────────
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

  // ── submit ────────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    setApiError(null);
    try {
      const payload = {
        ...form,
        duration_minutes: Number(form.duration_minutes) || 30,
        scheduled_at: new Date(form.scheduled_at).toISOString(),
      };
      const optionalFields = ["appointment_type", "reason", "notes"];
      for (const field of optionalFields) {
        if (!payload[field]) {
          if (isNew) delete payload[field];
          else payload[field] = null;
        }
      }
      if (isNew) delete payload.status;

      let res;
      if (isNew) {
        res = await appointmentsApi.create(payload);
      } else {
        res = await appointmentsApi.update(appointmentId, payload);
      }
      toast.success(isNew ? "Appointment created." : "Appointment saved.");
      onSaved?.(res.data);
      bsModalRef.current?.hide();
    } catch (err) {
      setApiError(
        err?.response?.data?.message ?? "Failed to save appointment.",
      );
    } finally {
      setSaving(false);
    }
  };

  // ── delete ────────────────────────────────────────────────────────────────────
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
          await appointmentsApi.remove(appointmentId);
          toast.success("Appointment deleted.");
          onDeleted?.(appointmentId);
          bsModalRef.current?.hide();
        } catch (err) {
          setApiError(
            err?.response?.data?.message ?? "Failed to delete appointment.",
          );
        } finally {
          setDeleting(false);
        }
      },
    });
  };

  // ── render ────────────────────────────────────────────────────────────────────
  const bodyLoading = refLoading || apptLoading;

  return (
    <>
      <div
        className="modal fade"
        ref={modalRef}
        tabIndex="-1"
        aria-labelledby="appointmentFormModalLabel"
        aria-hidden="true"
      >
        <div className="modal-dialog modal-lg modal-dialog-scrollable">
          <form
            className="modal-content"
            style={{ backgroundColor: "#fff", color: "#212529" }}
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="modal-header">
              <h5 className="modal-title" id="appointmentFormModalLabel">
                <i className="bi bi-calendar-plus me-2" aria-hidden="true" />
                {isNew ? "Schedule Appointment" : "Edit Appointment"}
              </h5>
              <button
                type="button"
                className="btn-close"
                onClick={() => bsModalRef.current?.hide()}
                aria-label="Close"
              />
            </div>

            <div className="modal-body">
              {apiError && (
                <div
                  className="alert alert-danger py-2 small mb-3"
                  role="alert"
                >
                  <i
                    className="bi bi-exclamation-triangle-fill me-2"
                    aria-hidden="true"
                  />
                  {apiError}
                </div>
              )}

              {bodyLoading ? (
                <div className="text-center py-4">
                  <div
                    className="spinner-border spinner-border-sm"
                    role="status"
                  >
                    <span className="visually-hidden">Loading…</span>
                  </div>
                </div>
              ) : (
                <div className="row g-3">
                  {/* ── Patient & Client ── */}
                  <div className="col-12">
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
                  </div>

                  {/* ── Date & Time ── */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="af-scheduled_at" className="form-label">
                      Date & Time{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="af-scheduled_at"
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

                  {/* ── Duration ── */}
                  <div className="col-6 col-md-2">
                    <label htmlFor="af-duration_minutes" className="form-label">
                      Duration (min)
                    </label>
                    <input
                      id="af-duration_minutes"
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

                  {/* ── Location ── */}
                  <div className="col-sm-6 col-md-6">
                    <label htmlFor="af-location_id" className="form-label">
                      Location{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <select
                      id="af-location_id"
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

                  {/* ── Provider ── */}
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

                  {/* ── Type ── */}
                  <div className="col-sm-6">
                    <label htmlFor="af-appointment_type" className="form-label">
                      Type
                    </label>
                    <select
                      id="af-appointment_type"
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

                  {/* ── Status (edit only) ── */}
                  {!isNew && (
                    <div className="col-sm-6">
                      <label htmlFor="af-status" className="form-label">
                        Status
                      </label>
                      <select
                        id="af-status"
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

                  {/* ── Reason ── */}
                  <div className="col-12">
                    <label htmlFor="af-reason" className="form-label">
                      Reason / Chief Complaint
                    </label>
                    <input
                      id="af-reason"
                      name="reason"
                      type="text"
                      className="form-control"
                      value={form.reason}
                      onChange={handleChange}
                      maxLength={500}
                      placeholder="e.g. Annual checkup, vomiting for 2 days…"
                    />
                  </div>

                  {/* ── Notes ── */}
                  <div className="col-12">
                    <label htmlFor="af-notes" className="form-label">
                      Internal Notes
                    </label>
                    <textarea
                      id="af-notes"
                      name="notes"
                      className="form-control"
                      rows={3}
                      value={form.notes}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              {!isNew && (
                <button
                  type="button"
                  className="btn btn-outline-danger me-auto"
                  onClick={handleDelete}
                  disabled={deleting || saving || bodyLoading}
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
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => bsModalRef.current?.hide()}
                disabled={saving || deleting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || deleting || bodyLoading}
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
                  "Schedule Appointment"
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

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
    </>
  );
};

export default AppointmentFormModal;

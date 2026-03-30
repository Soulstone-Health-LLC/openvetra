import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as visitsApi from "../../api/visits.js";
import PatientClientPicker from "../common/PatientClientPicker.jsx";
import ProviderPicker from "../common/ProviderPicker.jsx";

const EMPTY_FORM = {
  patient_id: "",
  client_id: "",
  location_id: "",
  provider_id: "",
  chief_complaint: "",
};

/**
 * CreateWalkInModal
 *
 * Props:
 *   show         — boolean
 *   onClose      — () => void — called when dismissed without saving
 *   onCreated    — (newVisit) => void — called with the created visit document
 *   patients     — array from patientsApi.getAll()
 *   clients      — array from clientsApi.getAll()
 *   locations    — array from locationsApi.getAll()
 *   users        — array from usersApi.getAll()
 *   persons      — array from personsApi.getAll()
 *   defaultDate  — Date object for the currently selected day
 */
const CreateWalkInModal = ({
  show,
  onClose,
  onCreated,
  patients = [],
  clients = [],
  locations = [],
  users = [],
  persons = [],
  defaultDate,
}) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [saving, setSaving] = useState(false);

  const activeLocations = locations.filter((l) => l.is_active !== false);

  // Initialise Bootstrap modal once
  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show / hide
  useEffect(() => {
    if (!bsModalRef.current) return;
    if (show) {
      setForm(EMPTY_FORM);
      setErrors({});
      setApiError(null);
      bsModalRef.current.show();
    } else {
      bsModalRef.current.hide();
    }
  }, [show]);

  // ── validation ────────────────────────────────────────────────────────────
  const validate = () => {
    const e = {};
    if (!form.patient_id) e.patient_id = "Patient is required.";
    if (!form.location_id) e.location_id = "Location is required.";
    return e;
  };

  // ── submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    // Build visit_date anchored to the currently selected calendar day
    const visitDate = defaultDate ? new Date(defaultDate) : new Date();
    visitDate.setHours(
      new Date().getHours(),
      new Date().getMinutes(),
      new Date().getSeconds(),
      0,
    );

    const payload = {
      patient_id: form.patient_id,
      location_id: form.location_id,
      visit_date: visitDate.toISOString(),
      ...(form.provider_id ? { provider_id: form.provider_id } : {}),
      ...(form.chief_complaint.trim()
        ? { chief_complaint: form.chief_complaint.trim() }
        : {}),
    };

    setSaving(true);
    setApiError(null);
    try {
      const res = await visitsApi.create(payload);
      const newVisit = res.data;
      toast.success("Walk-in visit created.");
      onCreated(newVisit);
      bsModalRef.current?.hide();
    } catch (err) {
      setApiError(
        err?.response?.data?.message ?? "Failed to create walk-in visit.",
      );
    } finally {
      setSaving(false);
    }
  };

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="createWalkInModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-lg modal-dialog-centered">
        <form
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="modal-header">
            <h5 className="modal-title" id="createWalkInModalLabel">
              <i className="bi bi-person-walking me-2" aria-hidden="true" />
              New Walk-In Visit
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
              <div className="alert alert-danger py-2 small mb-3" role="alert">
                <i
                  className="bi bi-exclamation-triangle-fill me-2"
                  aria-hidden="true"
                />
                {apiError}
              </div>
            )}

            {/* ── Patient picker ── */}
            <div className="mb-3">
              <PatientClientPicker
                patients={patients}
                clients={clients}
                patientId={form.patient_id}
                clientId={form.client_id}
                onChange={({ patient_id, client_id }) => {
                  setForm((f) => ({ ...f, patient_id, client_id }));
                  setErrors((e) => ({ ...e, patient_id: undefined }));
                }}
                errors={{ patient_id: errors.patient_id }}
              />
            </div>

            {/* ── Location ── */}
            <div className="mb-3">
              <label htmlFor="wi-location" className="form-label">
                Location <span className="text-danger">*</span>
              </label>
              <select
                id="wi-location"
                className={`form-select${errors.location_id ? " is-invalid" : ""}`}
                value={form.location_id}
                onChange={(e) => {
                  setForm((f) => ({ ...f, location_id: e.target.value }));
                  setErrors((er) => ({ ...er, location_id: undefined }));
                }}
              >
                <option value="">— Select location —</option>
                {activeLocations.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.name}
                  </option>
                ))}
              </select>
              {errors.location_id && (
                <div className="invalid-feedback">{errors.location_id}</div>
              )}
            </div>

            {/* ── Provider ── */}
            <div className="mb-3">
              <ProviderPicker
                value={form.provider_id}
                onChange={(id) => setForm((f) => ({ ...f, provider_id: id }))}
                users={users}
                persons={persons}
                id="wi-provider"
                label="Provider"
              />
            </div>

            {/* ── Chief complaint ── */}
            <div className="mb-3">
              <label htmlFor="wi-complaint" className="form-label">
                Chief Complaint
              </label>
              <input
                id="wi-complaint"
                type="text"
                className="form-control"
                placeholder="e.g. limping, not eating"
                value={form.chief_complaint}
                onChange={(e) =>
                  setForm((f) => ({ ...f, chief_complaint: e.target.value }))
                }
                maxLength={500}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => bsModalRef.current?.hide()}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true"
                  />
                  Creating…
                </>
              ) : (
                <>
                  <i className="bi bi-plus-lg me-1" aria-hidden="true" />
                  Create Walk-In
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateWalkInModal;

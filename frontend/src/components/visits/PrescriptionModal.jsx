import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as prescriptionsApi from "../../api/prescriptions.js";

const EMPTY = {
  medication_name: "",
  dosage: "",
  frequency: "",
  route: "",
  quantity: "",
  refills: 0,
  start_date: new Date().toISOString().slice(0, 10),
  end_date: "",
  notes: "",
};

/**
 * PrescriptionModal
 *
 * Props:
 *   show         — boolean
 *   onClose      — called when modal is dismissed without saving
 *   onSaved      — called with the created/updated prescription document
 *   visitId      — string
 *   patientId    — string
 *   locationId   — string
 *   item         — existing prescription document for edit mode (optional)
 */
const PrescriptionModal = ({
  show,
  onClose,
  onSaved,
  visitId,
  patientId,
  locationId,
  item,
}) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);

  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (show) {
      setError(null);
      setForm(
        item
          ? {
              medication_name: item.medication_name ?? "",
              dosage: item.dosage ?? "",
              frequency: item.frequency ?? "",
              route: item.route ?? "",
              quantity: item.quantity ?? "",
              refills: item.refills ?? 0,
              start_date: item.start_date
                ? new Date(item.start_date).toISOString().slice(0, 10)
                : new Date().toISOString().slice(0, 10),
              end_date: item.end_date
                ? new Date(item.end_date).toISOString().slice(0, 10)
                : "",
              notes: item.notes ?? "",
            }
          : EMPTY,
      );
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, item]);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "number" ? Number(value) : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.medication_name.trim()) {
      setError("Medication name is required.");
      return;
    }
    if (!form.dosage.trim()) {
      setError("Dosage is required.");
      return;
    }
    if (!form.frequency.trim()) {
      setError("Frequency is required.");
      return;
    }
    if (!form.quantity.toString().trim()) {
      setError("Quantity is required.");
      return;
    }
    if (!form.start_date) {
      setError("Start date is required.");
      return;
    }
    if (form.end_date && form.end_date < form.start_date) {
      setError("End date cannot be before start date.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        patient_id: patientId,
        visit_id: visitId,
        location_id: locationId,
        medication_name: form.medication_name.trim(),
        dosage: form.dosage.trim(),
        frequency: form.frequency.trim(),
        route: form.route || undefined,
        quantity: form.quantity.toString().trim(),
        refills: form.refills,
        start_date: form.start_date,
        end_date: form.end_date || undefined,
        notes: form.notes.trim() || undefined,
      };
      const res = item
        ? await prescriptionsApi.update(item._id, payload)
        : await prescriptionsApi.create(payload);
      toast.success(item ? "Prescription updated." : "Prescription added.");
      onSaved(res.data);
    } catch {
      setError("Failed to save prescription. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="prescriptionModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-header">
              <h5 className="modal-title" id="prescriptionModalLabel">
                {item ? "Edit Prescription" : "Add Prescription"}
              </h5>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={onClose}
              />
            </div>
            <div className="modal-body">
              {error && (
                <div className="alert alert-danger py-2 small">{error}</div>
              )}
              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Medication Name <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  name="medication_name"
                  className="form-control"
                  value={form.medication_name}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-sm-6">
                  <label className="form-label fw-semibold">
                    Dosage <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    name="dosage"
                    className="form-control"
                    value={form.dosage}
                    onChange={handleChange}
                    placeholder="e.g. 10mg"
                    required
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label fw-semibold">
                    Frequency <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    name="frequency"
                    className="form-control"
                    value={form.frequency}
                    onChange={handleChange}
                    placeholder="e.g. BID"
                    required
                  />
                </div>
              </div>
              <div className="row g-3 mb-3">
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">Route</label>
                  <select
                    name="route"
                    className="form-select"
                    value={form.route}
                    onChange={handleChange}
                  >
                    <option value="">— Select —</option>
                    <option value="oral">Oral</option>
                    <option value="topical">Topical</option>
                    <option value="injectable">Injectable</option>
                    <option value="ophthalmic">Ophthalmic</option>
                    <option value="otic">Otic</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">
                    Quantity <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    name="quantity"
                    className="form-control"
                    value={form.quantity}
                    onChange={handleChange}
                    placeholder="e.g. 30 tablets"
                    required
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">Refills</label>
                  <input
                    type="number"
                    name="refills"
                    className="form-control"
                    min="0"
                    value={form.refills}
                    onChange={handleChange}
                  />
                </div>
              </div>
              <div className="row g-3 mb-3">
                <div className="col-sm-6">
                  <label className="form-label fw-semibold">
                    Start Date <span className="text-danger">*</span>
                  </label>
                  <input
                    type="date"
                    name="start_date"
                    className="form-control"
                    value={form.start_date}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label fw-semibold">End Date</label>
                  <input
                    type="date"
                    name="end_date"
                    className="form-control"
                    value={form.end_date}
                    onChange={handleChange}
                  />
                </div>
              </div>
              <div className="mb-0">
                <label className="form-label fw-semibold">Notes</label>
                <textarea
                  name="notes"
                  className="form-control"
                  rows={2}
                  value={form.notes}
                  onChange={handleChange}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-1"
                      role="status"
                      aria-hidden="true"
                    />
                    Saving…
                  </>
                ) : item ? (
                  "Save Changes"
                ) : (
                  "Add Prescription"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PrescriptionModal;

import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as vaccinationsApi from "../../api/vaccinations.js";

const EMPTY = {
  vaccine_name: "",
  manufacturer: "",
  lot_number: "",
  administered_at: new Date().toISOString().slice(0, 10),
  expiration_date: "",
  due_date: "",
  notes: "",
};

/**
 * VaccinationModal
 *
 * Props:
 *   show         — boolean
 *   onClose      — called when modal is dismissed without saving
 *   onSaved      — called with the created/updated vaccination document
 *   visitId      — string
 *   patientId    — string
 *   locationId   — string
 *   item         — existing vaccination document for edit mode (optional)
 */
const VaccinationModal = ({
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
              vaccine_name: item.vaccine_name ?? "",
              manufacturer: item.manufacturer ?? "",
              lot_number: item.lot_number ?? "",
              administered_at: item.administered_at
                ? new Date(item.administered_at).toISOString().slice(0, 10)
                : new Date().toISOString().slice(0, 10),
              expiration_date: item.expiration_date
                ? new Date(item.expiration_date).toISOString().slice(0, 10)
                : "",
              due_date: item.due_date
                ? new Date(item.due_date).toISOString().slice(0, 10)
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
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.vaccine_name.trim()) {
      setError("Vaccine name is required.");
      return;
    }
    if (!form.administered_at) {
      setError("Administered date is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        patient_id: patientId,
        visit_id: visitId,
        location_id: locationId,
        vaccine_name: form.vaccine_name.trim(),
        manufacturer: form.manufacturer.trim() || undefined,
        lot_number: form.lot_number.trim() || undefined,
        administered_at: form.administered_at,
        expiration_date: form.expiration_date || undefined,
        due_date: form.due_date || undefined,
        notes: form.notes.trim() || undefined,
      };
      const res = item
        ? await vaccinationsApi.update(item._id, payload)
        : await vaccinationsApi.create(payload);
      toast.success(item ? "Vaccination updated." : "Vaccination recorded.");
      onSaved(res.data);
    } catch {
      setError("Failed to save vaccination. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="vaccinationModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-header">
              <h5 className="modal-title" id="vaccinationModalLabel">
                {item ? "Edit Vaccination" : "Record Vaccination"}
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
                  Vaccine Name <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  name="vaccine_name"
                  className="form-control"
                  value={form.vaccine_name}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-sm-6">
                  <label className="form-label fw-semibold">Manufacturer</label>
                  <input
                    type="text"
                    name="manufacturer"
                    className="form-control"
                    value={form.manufacturer}
                    onChange={handleChange}
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label fw-semibold">Lot Number</label>
                  <input
                    type="text"
                    name="lot_number"
                    className="form-control"
                    value={form.lot_number}
                    onChange={handleChange}
                  />
                </div>
              </div>
              <div className="row g-3 mb-3">
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">
                    Administered <span className="text-danger">*</span>
                  </label>
                  <input
                    type="date"
                    name="administered_at"
                    className="form-control"
                    value={form.administered_at}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">
                    Expiration Date
                  </label>
                  <input
                    type="date"
                    name="expiration_date"
                    className="form-control"
                    value={form.expiration_date}
                    onChange={handleChange}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">Due Date</label>
                  <input
                    type="date"
                    name="due_date"
                    className="form-control"
                    value={form.due_date}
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
                  "Record Vaccination"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default VaccinationModal;

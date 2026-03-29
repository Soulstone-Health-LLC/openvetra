import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as diagnosesApi from "../../api/diagnoses.js";

const EMPTY = {
  description: "",
  code: "",
  nature: "",
  status: "working",
  diagnosed_at: new Date().toISOString().slice(0, 10),
  notes: "",
};

/**
 * DiagnosisModal
 *
 * Props:
 *   show       — boolean
 *   onClose    — called when modal is dismissed without saving
 *   onSaved    — called with the created/updated diagnosis document
 *   visitId    — string
 *   patientId  — string
 *   item       — existing diagnosis document for edit mode (optional)
 */
const DiagnosisModal = ({
  show,
  onClose,
  onSaved,
  visitId,
  patientId,
  item,
}) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);

  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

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

  // Show/hide
  useEffect(() => {
    if (show) {
      setError(null);
      setForm(
        item
          ? {
              description: item.description ?? "",
              code: item.code ?? "",
              nature: item.nature ?? "",
              status: item.status ?? "working",
              diagnosed_at: item.diagnosed_at
                ? new Date(item.diagnosed_at).toISOString().slice(0, 10)
                : new Date().toISOString().slice(0, 10),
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
    if (!form.description.trim()) {
      setError("Description is required.");
      return;
    }
    if (!form.diagnosed_at) {
      setError("Date is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        patient_id: patientId,
        visit_id: visitId,
        description: form.description.trim(),
        code: form.code.trim() || undefined,
        nature: form.nature || undefined,
        status: form.status,
        diagnosed_at: form.diagnosed_at,
        notes: form.notes.trim() || undefined,
      };
      const res = item
        ? await diagnosesApi.update(item._id, payload)
        : await diagnosesApi.create(payload);
      toast.success(item ? "Diagnosis updated." : "Diagnosis added.");
      onSaved(res.data);
    } catch {
      setError("Failed to save diagnosis. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="diagnosisModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-header">
              <h5 className="modal-title" id="diagnosisModalLabel">
                {item ? "Edit Diagnosis" : "Add Diagnosis"}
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
                  Description <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  name="description"
                  className="form-control"
                  value={form.description}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Code</label>
                <input
                  type="text"
                  name="code"
                  className="form-control"
                  value={form.code}
                  onChange={handleChange}
                  placeholder="e.g. J02.9"
                />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-sm-6">
                  <label className="form-label fw-semibold">Nature</label>
                  <select
                    name="nature"
                    className="form-select"
                    value={form.nature}
                    onChange={handleChange}
                  >
                    <option value="">— Select —</option>
                    <option value="acute">Acute</option>
                    <option value="chronic">Chronic</option>
                    <option value="self-limiting">Self-limiting</option>
                  </select>
                </div>
                <div className="col-sm-6">
                  <label className="form-label fw-semibold">Status</label>
                  <select
                    name="status"
                    className="form-select"
                    value={form.status}
                    onChange={handleChange}
                  >
                    <option value="working">Working</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="resolved">Resolved</option>
                    <option value="in error">In Error</option>
                  </select>
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Date <span className="text-danger">*</span>
                </label>
                <input
                  type="date"
                  name="diagnosed_at"
                  className="form-control"
                  value={form.diagnosed_at}
                  onChange={handleChange}
                  required
                />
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
                  "Add Diagnosis"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default DiagnosisModal;

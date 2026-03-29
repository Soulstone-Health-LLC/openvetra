import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as labResultsApi from "../../api/labResults.js";

const EMPTY = {
  test_name: "",
  result_value: "",
  unit: "",
  reference_range: "",
  status: "pending",
  collected_at: "",
  resulted_at: "",
  notes: "",
};

/**
 * LabResultModal
 *
 * Props:
 *   show         — boolean
 *   onClose      — called when modal is dismissed without saving
 *   onSaved      — called with the created/updated lab result document
 *   visitId      — string
 *   patientId    — string
 *   locationId   — string
 *   item         — existing lab result document for edit mode (optional)
 */
const LabResultModal = ({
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
              test_name: item.test_name ?? "",
              result_value: item.result_value ?? "",
              unit: item.unit ?? "",
              reference_range: item.reference_range ?? "",
              status: item.status ?? "pending",
              collected_at: item.collected_at
                ? new Date(item.collected_at).toISOString().slice(0, 10)
                : "",
              resulted_at: item.resulted_at
                ? new Date(item.resulted_at).toISOString().slice(0, 10)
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
    if (!form.test_name.trim()) {
      setError("Test name is required.");
      return;
    }
    if (!form.result_value.trim()) {
      setError("Result value is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        patient_id: patientId,
        visit_id: visitId,
        location_id: locationId,
        test_name: form.test_name.trim(),
        result_value: form.result_value.trim(),
        unit: form.unit.trim() || undefined,
        reference_range: form.reference_range.trim() || undefined,
        status: form.status,
        collected_at: form.collected_at || undefined,
        resulted_at: form.resulted_at || undefined,
        notes: form.notes.trim() || undefined,
      };
      const res = item
        ? await labResultsApi.update(item._id, payload)
        : await labResultsApi.create(payload);
      toast.success(item ? "Lab result updated." : "Lab result added.");
      onSaved(res.data);
    } catch {
      setError("Failed to save lab result. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="labResultModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-header">
              <h5 className="modal-title" id="labResultModalLabel">
                {item ? "Edit Lab Result" : "Add Lab Result"}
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
                  Test Name <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  name="test_name"
                  className="form-control"
                  value={form.test_name}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-sm-5">
                  <label className="form-label fw-semibold">
                    Result Value <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    name="result_value"
                    className="form-control"
                    value={form.result_value}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="col-sm-3">
                  <label className="form-label fw-semibold">Unit</label>
                  <input
                    type="text"
                    name="unit"
                    className="form-control"
                    value={form.unit}
                    onChange={handleChange}
                    placeholder="e.g. mg/dL"
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">
                    Reference Range
                  </label>
                  <input
                    type="text"
                    name="reference_range"
                    className="form-control"
                    value={form.reference_range}
                    onChange={handleChange}
                    placeholder="e.g. 70–110"
                  />
                </div>
              </div>
              <div className="row g-3 mb-3">
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">Status</label>
                  <select
                    name="status"
                    className="form-select"
                    value={form.status}
                    onChange={handleChange}
                  >
                    <option value="pending">Pending</option>
                    <option value="final">Final</option>
                    <option value="corrected">Corrected</option>
                    <option value="in error">In Error</option>
                  </select>
                </div>
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">Collected</label>
                  <input
                    type="date"
                    name="collected_at"
                    className="form-control"
                    value={form.collected_at}
                    onChange={handleChange}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label fw-semibold">Resulted</label>
                  <input
                    type="date"
                    name="resulted_at"
                    className="form-control"
                    value={form.resulted_at}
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
                  "Add Lab Result"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default LabResultModal;

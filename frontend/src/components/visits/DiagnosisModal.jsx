import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as diagnosesApi from "../../api/diagnoses.js";
import * as usersApi from "../../api/users.js";
import * as personsApi from "../../api/persons.js";
import CodePicker from "../common/CodePicker.jsx";
import DateInput from "../common/DateInput.jsx";
import ProviderPicker from "../common/ProviderPicker.jsx";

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

const EMPTY = {
  description: "",
  code: "",
  nature: "",
  status: "working",
  diagnosed_at: new Date().toISOString().slice(0, 10),
  resolved_at: "",
  diagnosed_by: "",
  notes: "",
};

const fmt = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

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

  // tabs: "new" | "existing"
  const [activeTab, setActiveTab] = useState("new");

  // ── new-diagnosis form state ──
  const [form, setForm] = useState(EMPTY);
  const [descriptionMode, setDescriptionMode] = useState("catalog");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);

  // ── existing-diagnoses state ──
  const [existing, setExisting] = useState([]);
  const [existingLoading, setExistingLoading] = useState(false);
  const [associating, setAssociating] = useState(null); // dx._id being saved

  const vetPersons = persons.filter((p) => p.staff_role === "veterinarian");

  // Load providers once on mount (non-critical — silently ignore failures)
  useEffect(() => {
    Promise.all([usersApi.getAll(), personsApi.getAll()])
      .then(([uRes, pRes]) => {
        setUsers(uRes.data ?? []);
        setPersons(pRes.data ?? []);
      })
      .catch(() => {});
  }, []);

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

  // Show/hide + populate form; load existing diagnoses when opening
  useEffect(() => {
    if (show) {
      setApiError(null);
      setErrors({});
      setDescriptionMode("catalog");
      // If editing an existing item, open straight to the new/edit tab
      setActiveTab(item ? "new" : "new");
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
              resolved_at: item.resolved_at
                ? new Date(item.resolved_at).toISOString().slice(0, 10)
                : "",
              diagnosed_by: item.diagnosed_by ? String(item.diagnosed_by) : "",
              notes: item.notes ?? "",
            }
          : EMPTY,
      );

      // Fetch patient's existing diagnoses for the "existing" tab
      if (patientId) {
        setExistingLoading(true);
        diagnosesApi
          .getByPatient(patientId)
          .then((res) => setExisting(res.data ?? []))
          .catch(() => setExisting([]))
          .finally(() => setExistingLoading(false));
      }

      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, item, patientId]);

  // ── new-diagnosis handlers ────────────────────────────────────────────────

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleDescriptionChange = (text, entry) => {
    setForm((f) => {
      const updates = { description: text };
      if (entry && !f.code && entry.code) updates.code = entry.code;
      return { ...f, ...updates };
    });
    if (errors.description)
      setErrors((prev) => ({ ...prev, description: undefined }));
  };

  const validate = () => {
    const errs = {};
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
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
        diagnosed_by: form.diagnosed_by || undefined,
        notes: form.notes.trim() || undefined,
      };
      if (form.status === "resolved") {
        payload.resolved_at = form.resolved_at || undefined;
      }
      const res = item
        ? await diagnosesApi.update(item._id, payload)
        : await diagnosesApi.create(payload);
      toast.success(item ? "Diagnosis updated." : "Diagnosis added.");
      onSaved(res.data);
    } catch {
      setApiError("Failed to save diagnosis. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ── existing-diagnosis handler ────────────────────────────────────────────

  const handleAssociate = async (dx) => {
    setAssociating(dx._id);
    try {
      const res = await diagnosesApi.update(dx._id, { visit_id: visitId });
      toast.success("Diagnosis associated with this visit.");
      onSaved(res.data);
    } catch {
      toast.error("Failed to associate diagnosis.");
    } finally {
      setAssociating(null);
    }
  };

  // Diagnoses not yet linked to this visit
  const unlinked = existing.filter(
    (dx) => !visitId || String(dx.visit_id) !== String(visitId),
  );

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="diagnosisModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-lg modal-dialog-scrollable">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          {/* ── Modal header ── */}
          <div className="modal-header">
            <h5 className="modal-title" id="diagnosisModalLabel">
              {item ? "Edit Diagnosis" : "Diagnosis"}
            </h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
            />
          </div>

          {/* ── Tabs ── */}
          {!item && !!visitId && (
            <div className="border-bottom px-3">
              <ul className="nav nav-underline nav-fill" role="tablist">
                <li className="nav-item" role="presentation">
                  <button
                    className={`nav-link${activeTab === "new" ? " active" : ""}`}
                    role="tab"
                    aria-selected={activeTab === "new"}
                    onClick={() => setActiveTab("new")}
                  >
                    <i className="bi bi-plus-circle me-1" aria-hidden="true" />
                    New Diagnosis
                  </button>
                </li>
                <li className="nav-item" role="presentation">
                  <button
                    className={`nav-link${activeTab === "existing" ? " active" : ""}`}
                    role="tab"
                    aria-selected={activeTab === "existing"}
                    onClick={() => setActiveTab("existing")}
                  >
                    <i className="bi bi-link-45deg me-1" aria-hidden="true" />
                    Link Existing
                    {unlinked.length > 0 && (
                      <span className="badge bg-secondary ms-2">
                        {unlinked.length}
                      </span>
                    )}
                  </button>
                </li>
              </ul>
            </div>
          )}

          {/* ── New Diagnosis tab ── */}
          {(activeTab === "new" || item) && (
            <form
              onSubmit={handleSubmit}
              noValidate
              style={{
                display: "flex",
                flexDirection: "column",
                flex: "1 1 auto",
                overflow: "hidden",
                minHeight: 0,
              }}
            >
              <div className="modal-body">
                {apiError && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {apiError}
                  </div>
                )}

                {/* Description — catalog / manual toggle */}
                <div className="mb-3">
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
                      <label htmlFor="dx-description" className="form-label">
                        Description{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id="dx-description"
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

                <div className="row g-3">
                  {/* Code */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="dx-code" className="form-label">
                      Code{" "}
                      <span className="text-muted small">(ICD-10 / VeNom)</span>
                    </label>
                    <input
                      id="dx-code"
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
                    <label htmlFor="dx-nature" className="form-label">
                      Nature
                    </label>
                    <select
                      id="dx-nature"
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
                    <label htmlFor="dx-status" className="form-label">
                      Status
                    </label>
                    <select
                      id="dx-status"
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

                  {/* Resolved At — only when status = resolved */}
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

                  {/* Notes */}
                  <div className="col-12">
                    <label htmlFor="dx-notes" className="form-label">
                      Notes
                    </label>
                    <textarea
                      id="dx-notes"
                      name="notes"
                      className="form-control"
                      rows={2}
                      value={form.notes}
                      onChange={handleChange}
                      maxLength={2000}
                      placeholder="Optional clinical notes…"
                    />
                  </div>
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
          )}

          {/* ── Link Existing tab ── */}
          {activeTab === "existing" && !item && !!visitId && (
            <>
              <div className="modal-body">
                {existingLoading ? (
                  <div className="text-center py-4">
                    <div
                      className="spinner-border spinner-border-sm"
                      role="status"
                    >
                      <span className="visually-hidden">Loading…</span>
                    </div>
                  </div>
                ) : unlinked.length === 0 ? (
                  <p className="text-secondary small fst-italic mb-0 text-center py-3">
                    No unlinked diagnoses found for this patient.
                  </p>
                ) : (
                  <ul
                    className="list-group list-group-flush"
                    style={{ backgroundColor: "#fff", color: "#212529" }}
                  >
                    {unlinked.map((dx) => (
                      <li
                        key={dx._id}
                        className="list-group-item d-flex align-items-start justify-content-between gap-3 px-0 py-2"
                        style={{ backgroundColor: "#fff", color: "#212529" }}
                      >
                        <div className="min-w-0 flex-grow-1">
                          <div className="fw-semibold small">
                            {dx.description}
                            {dx.code && (
                              <span className="text-secondary ms-1">
                                ({dx.code})
                              </span>
                            )}
                          </div>
                          <div className="small text-secondary">
                            {fmt(dx.diagnosed_at)}
                            {dx.nature && ` · ${dx.nature}`}
                            {dx.status && ` · ${dx.status}`}
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleAssociate(dx)}
                            disabled={associating === dx._id}
                          >
                            {associating === dx._id ? (
                              <span
                                className="spinner-border spinner-border-sm"
                                role="status"
                                aria-hidden="true"
                              />
                            ) : (
                              <>
                                <i
                                  className="bi bi-link-45deg me-1"
                                  aria-hidden="true"
                                />
                                Link
                              </>
                            )}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onClose}
                >
                  Close
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default DiagnosisModal;

import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as labResultsApi from "../../api/labResults.js";
import * as locationsApi from "../../api/locations.js";
import * as patientsApi from "../../api/patients.js";
import * as clientsApi from "../../api/clients.js";
import CodePicker from "../common/CodePicker.jsx";
import PatientClientPicker from "../common/PatientClientPicker.jsx";
import DateInput from "../common/DateInput.jsx";
import PercentInput from "../common/PercentInput.jsx";
import CurrencyInput from "../common/CurrencyInput.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "final", label: "Final" },
  { value: "corrected", label: "Corrected" },
  { value: "in error", label: "In Error" },
];

const EMPTY = {
  test_name: "",
  result_value: "",
  unit: "",
  reference_range: "",
  status: "pending",
  collected_at: "",
  resulted_at: "",
  notes: "",
  billing_quantity: 1,
  unit_price: "",
  is_taxable: false,
  tax_rate: 0,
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

  // tabs: "new" | "existing"
  const [activeTab, setActiveTab] = useState("new");

  // ── new lab result form state ──
  const [form, setForm] = useState(EMPTY);
  const [testNameMode, setTestNameMode] = useState("catalog");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  // ── existing lab results state ──
  const [existing, setExisting] = useState([]);
  const [existingLoading, setExistingLoading] = useState(false);
  const [associating, setAssociating] = useState(null); // lr._id being linked
  const [locations, setLocations] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");

  // Load locations, patients, and clients once on mount (non-critical — silently ignore failures)
  useEffect(() => {
    Promise.all([
      locationsApi.getAll({ is_active: true }),
      patientsApi.getAll({ limit: 2000 }),
      clientsApi.getAll({ limit: 2000 }),
    ])
      .then(([locRes, patRes, cliRes]) => {
        setLocations(locRes.data ?? []);
        setPatients(patRes.data.data ?? []);
        setClients(cliRes.data.data ?? []);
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

  // Show/hide + populate form; load existing lab results when opening
  useEffect(() => {
    if (show) {
      setApiError(null);
      setErrors({});
      setTestNameMode(item ? "manual" : "catalog");
      setActiveTab("new");
      setSelectedLocationId(
        item?.location_id ? String(item.location_id) : (locationId ?? ""),
      );
      setSelectedPatientId(item?.patient_id ? String(item.patient_id) : "");
      setSelectedClientId(item?.client_id ? String(item.client_id) : "");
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
              billing_quantity: item.billing_quantity ?? 1,
              unit_price: item.unit_price ?? "",
              is_taxable: item.is_taxable ?? false,
              tax_rate: item.tax_rate ?? 0,
            }
          : EMPTY,
      );

      if (patientId) {
        setExistingLoading(true);
        labResultsApi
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

  // ── new lab result handlers ────────────────────────────────────────────────

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleTestNameChange = (text, entry) => {
    setForm((f) => {
      const updates = { test_name: text };
      if (entry) {
        if (entry.amount != null) updates.unit_price = String(entry.amount);
        if (entry.tax_rate != null) {
          updates.tax_rate = entry.tax_rate;
          updates.is_taxable = entry.tax_rate > 0;
        }
      }
      return { ...f, ...updates };
    });
    if (errors.test_name)
      setErrors((prev) => ({ ...prev, test_name: undefined }));
  };

  const validate = () => {
    const errs = {};
    if (!patientId && !selectedPatientId)
      errs.patient_id = "Patient is required.";
    if (!locationId && !selectedLocationId)
      errs.location_id = "Location is required.";
    if (!form.test_name.trim()) errs.test_name = "Test name is required.";
    if (!form.result_value.trim())
      errs.result_value = "Result value is required.";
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
        patient_id: selectedPatientId || patientId,
        client_id: selectedClientId || undefined,
        visit_id: visitId,
        location_id: selectedLocationId || locationId,
        test_name: form.test_name.trim(),
        result_value: form.result_value.trim(),
        unit: form.unit.trim() || undefined,
        reference_range: form.reference_range.trim() || undefined,
        status: form.status,
        collected_at: form.collected_at || undefined,
        resulted_at: form.resulted_at || undefined,
        notes: form.notes.trim() || undefined,
        billing_quantity: Number(form.billing_quantity) || 1,
        unit_price:
          form.unit_price !== "" ? Number(form.unit_price) : undefined,
        is_taxable: form.is_taxable,
        tax_rate: form.is_taxable ? Number(form.tax_rate) || 0 : 0,
      };
      const res = item
        ? await labResultsApi.update(item._id, payload)
        : await labResultsApi.create(payload);
      toast.success(item ? "Lab result updated." : "Lab result added.");
      onSaved(res.data);
    } catch {
      setApiError("Failed to save lab result. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ── existing lab result handler ───────────────────────────────────────────

  const handleAssociate = async (lr) => {
    setAssociating(lr._id);
    try {
      const res = await labResultsApi.update(lr._id, { visit_id: visitId });
      toast.success("Lab result associated with this visit.");
      onSaved(res.data);
    } catch {
      toast.error("Failed to associate lab result.");
    } finally {
      setAssociating(null);
    }
  };

  const unlinked = existing.filter(
    (lr) => !visitId || String(lr.visit_id) !== String(visitId),
  );

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="labResultModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-lg modal-dialog-scrollable">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          {/* ── Modal header ── */}
          <div className="modal-header">
            <h5 className="modal-title" id="labResultModalLabel">
              {item ? "Edit Lab Result" : "Lab Result"}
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
                    New Lab Result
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

          {/* ── New Lab Result tab ── */}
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

                {/* Patient — shown when not pre-supplied by a visit */}
                {!patientId && (
                  <div className="row mb-3">
                    <PatientClientPicker
                      patients={patients}
                      clients={clients}
                      patientId={selectedPatientId}
                      clientId={selectedClientId}
                      onChange={({ patient_id, client_id }) => {
                        setSelectedPatientId(patient_id);
                        setSelectedClientId(client_id);
                        if (errors.patient_id)
                          setErrors((prev) => ({
                            ...prev,
                            patient_id: undefined,
                          }));
                      }}
                      errors={errors}
                    />
                  </div>
                )}

                {/* Test name — catalog / manual toggle */}
                <div className="mb-3">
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
                      id="lr-test_name"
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
                      <label htmlFor="lr-test_name" className="form-label">
                        Test Name{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id="lr-test_name"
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

                <div className="row g-3">
                  {/* Location — shown when not pre-supplied by a visit */}
                  {!locationId && (
                    <div className="col-12">
                      <label htmlFor="lr-location_id" className="form-label">
                        Location{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <select
                        id="lr-location_id"
                        className={`form-select${errors.location_id ? " is-invalid" : ""}`}
                        value={selectedLocationId}
                        onChange={(e) => {
                          setSelectedLocationId(e.target.value);
                          if (errors.location_id)
                            setErrors((prev) => ({
                              ...prev,
                              location_id: undefined,
                            }));
                        }}
                      >
                        <option value="">— Select location —</option>
                        {locations.map((loc) => (
                          <option key={loc._id} value={loc._id}>
                            {loc.name}
                          </option>
                        ))}
                      </select>
                      {errors.location_id && (
                        <div className="invalid-feedback">
                          {errors.location_id}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Result Value */}
                  <div className="col-sm-5">
                    <label htmlFor="lr-result_value" className="form-label">
                      Result Value{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="lr-result_value"
                      name="result_value"
                      type="text"
                      className={`form-control${errors.result_value ? " is-invalid" : ""}`}
                      value={form.result_value}
                      onChange={handleChange}
                    />
                    {errors.result_value && (
                      <div className="invalid-feedback">
                        {errors.result_value}
                      </div>
                    )}
                  </div>

                  {/* Unit */}
                  <div className="col-sm-3">
                    <label htmlFor="lr-unit" className="form-label">
                      Unit
                    </label>
                    <input
                      id="lr-unit"
                      name="unit"
                      type="text"
                      className="form-control"
                      value={form.unit}
                      onChange={handleChange}
                      placeholder="e.g. mg/dL"
                    />
                  </div>

                  {/* Reference Range */}
                  <div className="col-sm-4">
                    <label htmlFor="lr-reference_range" className="form-label">
                      Reference Range
                    </label>
                    <input
                      id="lr-reference_range"
                      name="reference_range"
                      type="text"
                      className="form-control"
                      value={form.reference_range}
                      onChange={handleChange}
                      placeholder="e.g. 70–110"
                    />
                  </div>

                  {/* Status */}
                  <div className="col-sm-4">
                    <label htmlFor="lr-status" className="form-label">
                      Status
                    </label>
                    <select
                      id="lr-status"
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

                  {/* Collected At */}
                  <div className="col-sm-4">
                    <DateInput
                      id="lr-collected_at"
                      name="collected_at"
                      label="Collected"
                      value={form.collected_at}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "collected_at", value: val },
                        })
                      }
                    />
                  </div>

                  {/* Resulted At */}
                  <div className="col-sm-4">
                    <DateInput
                      id="lr-resulted_at"
                      name="resulted_at"
                      label="Resulted"
                      value={form.resulted_at}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "resulted_at", value: val },
                        })
                      }
                    />
                  </div>

                  {/* Notes */}
                  <div className="col-12">
                    <label htmlFor="lr-notes" className="form-label">
                      Notes
                    </label>
                    <textarea
                      id="lr-notes"
                      name="notes"
                      className="form-control"
                      rows={2}
                      value={form.notes}
                      onChange={handleChange}
                      maxLength={2000}
                    />
                  </div>

                  {/* ── Billing ───────────────────────────────────────── */}
                  <div className="col-12 mt-2">
                    <hr className="mt-0 mb-2" />
                    <p className="small fw-semibold text-secondary mb-2">
                      Billing
                    </p>
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="lr-billing_quantity" className="form-label">
                      Billing Qty
                    </label>
                    <input
                      id="lr-billing_quantity"
                      name="billing_quantity"
                      type="number"
                      min="1"
                      className="form-control"
                      value={form.billing_quantity}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="col-sm-4">
                    <CurrencyInput
                      id="lr-unit_price"
                      name="unit_price"
                      label="Unit Price"
                      value={form.unit_price}
                      onChange={(v) =>
                        setForm((f) => ({ ...f, unit_price: v }))
                      }
                    />
                  </div>
                  <div className="col-sm-4 d-flex flex-column justify-content-end">
                    <div className="form-check mb-1">
                      <input
                        type="checkbox"
                        name="is_taxable"
                        id="lr-is_taxable"
                        className="form-check-input"
                        checked={form.is_taxable}
                        onChange={handleChange}
                      />
                      <label
                        className="form-check-label"
                        htmlFor="lr-is_taxable"
                      >
                        Taxable
                      </label>
                    </div>
                  </div>
                  {form.is_taxable && (
                    <div className="col-sm-4">
                      <PercentInput
                        id="lr-tax_rate"
                        name="tax_rate"
                        label="Tax Rate"
                        value={String(form.tax_rate)}
                        onChange={(v) =>
                          setForm((f) => ({ ...f, tax_rate: v }))
                        }
                      />
                    </div>
                  )}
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
                    No unlinked lab results found for this patient.
                  </p>
                ) : (
                  <ul
                    className="list-group list-group-flush"
                    style={{ backgroundColor: "#fff", color: "#212529" }}
                  >
                    {unlinked.map((lr) => (
                      <li
                        key={lr._id}
                        className="list-group-item d-flex align-items-start justify-content-between gap-3 px-0 py-2"
                        style={{ backgroundColor: "#fff", color: "#212529" }}
                      >
                        <div className="min-w-0 flex-grow-1">
                          <div className="fw-semibold small">
                            {lr.test_name}
                          </div>
                          <div className="small text-secondary">
                            {[
                              lr.result_value
                                ? `${lr.result_value}${lr.unit ? ` ${lr.unit}` : ""}`
                                : null,
                              lr.reference_range
                                ? `ref ${lr.reference_range}`
                                : null,
                              fmt(lr.collected_at),
                              lr.status,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleAssociate(lr)}
                            disabled={associating === lr._id}
                          >
                            {associating === lr._id ? (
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

export default LabResultModal;

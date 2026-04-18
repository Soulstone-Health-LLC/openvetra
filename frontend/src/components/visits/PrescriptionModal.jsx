import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as prescriptionsApi from "../../api/prescriptions.js";
import * as locationsApi from "../../api/locations.js";
import * as patientsApi from "../../api/patients.js";
import * as clientsApi from "../../api/clients.js";
import * as usersApi from "../../api/users.js";
import * as personsApi from "../../api/persons.js";
import CodePicker from "../common/CodePicker.jsx";
import PatientClientPicker from "../common/PatientClientPicker.jsx";
import DateInput from "../common/DateInput.jsx";
import ProviderPicker from "../common/ProviderPicker.jsx";
import PercentInput from "../common/PercentInput.jsx";
import CurrencyInput from "../common/CurrencyInput.jsx";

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

const EMPTY = {
  medication_name: "",
  dosage: "",
  frequency: "",
  route: "",
  quantity: "",
  refills: 0,
  start_date: new Date().toISOString().slice(0, 10),
  end_date: "",
  prescribed_by: "",
  notes: "",
  status: "active",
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

  // tabs: "new" | "existing"
  const [activeTab, setActiveTab] = useState("new");

  // ── new-prescription form state ──
  const [form, setForm] = useState(EMPTY);
  const [medicationMode, setMedicationMode] = useState("catalog");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);
  const [locations, setLocations] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");

  // ── existing-prescriptions state ──
  const [existing, setExisting] = useState([]);
  const [existingLoading, setExistingLoading] = useState(false);
  const [associating, setAssociating] = useState(null); // rx._id being linked

  const vetPersons = persons.filter((p) => p.staff_role === "veterinarian");

  // Load providers, locations, and patients once on mount (non-critical — silently ignore failures)
  useEffect(() => {
    Promise.all([
      usersApi.getAll(),
      personsApi.getAll(),
      locationsApi.getAll({ is_active: true }),
      patientsApi.getAll({ limit: 2000 }),
      clientsApi.getAll({ limit: 2000 }),
    ])
      .then(([uRes, pRes, locRes, patRes, cliRes]) => {
        setUsers(uRes.data ?? []);
        setPersons(pRes.data ?? []);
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

  // Show/hide + populate form; load existing prescriptions when opening
  useEffect(() => {
    if (show) {
      setApiError(null);
      setErrors({});
      setMedicationMode(item ? "manual" : "catalog");
      setActiveTab("new");
      setSelectedLocationId(
        item?.location_id ? String(item.location_id) : (locationId ?? ""),
      );
      setSelectedPatientId(item?.patient_id ? String(item.patient_id) : "");
      setSelectedClientId(item?.client_id ? String(item.client_id) : "");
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
              prescribed_by: item.prescribed_by
                ? String(item.prescribed_by)
                : "",
              notes: item.notes ?? "",
              status: item.status ?? "active",
              billing_quantity: item.billing_quantity ?? 1,
              unit_price: item.unit_price ?? "",
              is_taxable: item.is_taxable ?? false,
              tax_rate: item.tax_rate ?? 0,
            }
          : EMPTY,
      );

      // Fetch patient's existing prescriptions for the "existing" tab
      if (patientId) {
        setExistingLoading(true);
        prescriptionsApi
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

  // ── new-prescription handlers ─────────────────────────────────────────────

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        type === "checkbox"
          ? checked
          : type === "number"
            ? Number(value)
            : value,
    }));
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
        if (entry.amount != null) updates.unit_price = String(entry.amount);
        if (entry.tax_rate != null) {
          updates.tax_rate = entry.tax_rate;
          updates.is_taxable = entry.tax_rate > 0;
        }
      }
      return { ...f, ...updates };
    });
    if (errors.medication_name)
      setErrors((prev) => ({ ...prev, medication_name: undefined }));
  };

  const validate = () => {
    const errs = {};
    if (!patientId && !selectedPatientId)
      errs.patient_id = "Patient is required.";
    if (!locationId && !selectedLocationId)
      errs.location_id = "Location is required.";
    if (!form.medication_name.trim())
      errs.medication_name = "Medication name is required.";
    if (!form.dosage.trim()) errs.dosage = "Dosage is required.";
    if (!form.frequency.trim()) errs.frequency = "Frequency is required.";
    if (!form.quantity.toString().trim())
      errs.quantity = "Quantity is required.";
    if (!form.start_date) errs.start_date = "Start date is required.";
    if (form.end_date && form.start_date && form.end_date < form.start_date)
      errs.end_date = "End date cannot be before start date.";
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
        medication_name: form.medication_name.trim(),
        dosage: form.dosage.trim(),
        frequency: form.frequency.trim(),
        route: form.route || undefined,
        quantity: form.quantity.toString().trim(),
        refills: Number(form.refills) || 0,
        start_date: form.start_date,
        end_date: form.end_date || undefined,
        prescribed_by: form.prescribed_by || undefined,
        notes: form.notes.trim() || undefined,
        billing_quantity: Number(form.billing_quantity) || 1,
        unit_price:
          form.unit_price !== "" ? Number(form.unit_price) : undefined,
        is_taxable: form.is_taxable,
        tax_rate: form.is_taxable ? Number(form.tax_rate) || 0 : 0,
      };
      if (item) payload.status = form.status;
      const res = item
        ? await prescriptionsApi.update(item._id, payload)
        : await prescriptionsApi.create(payload);
      toast.success(item ? "Prescription updated." : "Prescription added.");
      onSaved(res.data);
    } catch {
      setApiError("Failed to save prescription. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ── existing-prescription handler ─────────────────────────────────────────

  const handleAssociate = async (rx) => {
    setAssociating(rx._id);
    try {
      const res = await prescriptionsApi.update(rx._id, { visit_id: visitId });
      toast.success("Prescription associated with this visit.");
      onSaved(res.data);
    } catch {
      toast.error("Failed to associate prescription.");
    } finally {
      setAssociating(null);
    }
  };

  // Prescriptions not yet linked to this visit
  const unlinked = existing.filter(
    (rx) => !visitId || String(rx.visit_id) !== String(visitId),
  );

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="prescriptionModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-lg modal-dialog-scrollable">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          {/* ── Modal header ── */}
          <div className="modal-header">
            <h5 className="modal-title" id="prescriptionModalLabel">
              {item ? "Edit Prescription" : "Prescription"}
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
                    New Prescription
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

          {/* ── New Prescription tab ── */}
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

                {/* Medication name — catalog / manual toggle */}
                <div className="mb-3">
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
                      <label
                        htmlFor="rx-medication_name"
                        className="form-label"
                      >
                        Medication Name{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id="rx-medication_name"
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

                <div className="row g-3">
                  {/* Location — shown when not pre-supplied by a visit */}
                  {!locationId && (
                    <div className="col-12">
                      <label htmlFor="rx-location_id" className="form-label">
                        Location{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <select
                        id="rx-location_id"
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

                  {/* Dosage */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="rx-dosage" className="form-label">
                      Dosage{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="rx-dosage"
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

                  {/* Frequency */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="rx-frequency" className="form-label">
                      Frequency{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="rx-frequency"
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

                  {/* Route */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="rx-route" className="form-label">
                      Route
                    </label>
                    <select
                      id="rx-route"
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

                  {/* Quantity */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="rx-quantity" className="form-label">
                      Quantity{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="rx-quantity"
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

                  {/* Refills */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="rx-refills" className="form-label">
                      Refills
                    </label>
                    <input
                      id="rx-refills"
                      name="refills"
                      type="number"
                      min="0"
                      className="form-control"
                      value={form.refills}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Status — edit mode only */}
                  {item && (
                    <div className="col-sm-6 col-md-4">
                      <label htmlFor="rx-status" className="form-label">
                        Status
                      </label>
                      <select
                        id="rx-status"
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

                  {/* Start Date */}
                  <div className="col-sm-6 col-md-4">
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

                  {/* End Date */}
                  <div className="col-sm-6 col-md-4">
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

                  {/* Prescribed By */}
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

                  {/* Notes */}
                  <div className="col-12">
                    <label htmlFor="rx-notes" className="form-label">
                      Notes
                    </label>
                    <textarea
                      id="rx-notes"
                      name="notes"
                      className="form-control"
                      rows={2}
                      value={form.notes}
                      onChange={handleChange}
                      maxLength={2000}
                      placeholder="Instructions or clinical rationale…"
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
                    <label htmlFor="rx-billing_quantity" className="form-label">
                      Billing Qty
                    </label>
                    <input
                      id="rx-billing_quantity"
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
                      id="rx-unit_price"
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
                        id="rx-is_taxable"
                        className="form-check-input"
                        checked={form.is_taxable}
                        onChange={handleChange}
                      />
                      <label
                        className="form-check-label"
                        htmlFor="rx-is_taxable"
                      >
                        Taxable
                      </label>
                    </div>
                  </div>
                  {form.is_taxable && (
                    <div className="col-sm-4">
                      <PercentInput
                        id="rx-tax_rate"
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
                    "Add Prescription"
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
                    No unlinked prescriptions found for this patient.
                  </p>
                ) : (
                  <ul
                    className="list-group list-group-flush"
                    style={{ backgroundColor: "#fff", color: "#212529" }}
                  >
                    {unlinked.map((rx) => (
                      <li
                        key={rx._id}
                        className="list-group-item d-flex align-items-start justify-content-between gap-3 px-0 py-2"
                        style={{ backgroundColor: "#fff", color: "#212529" }}
                      >
                        <div className="min-w-0 flex-grow-1">
                          <div className="fw-semibold small">
                            {rx.medication_name}
                          </div>
                          <div className="small text-secondary">
                            {[
                              rx.dosage,
                              rx.frequency,
                              rx.route,
                              fmt(rx.start_date),
                              rx.status,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleAssociate(rx)}
                            disabled={associating === rx._id}
                          >
                            {associating === rx._id ? (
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

export default PrescriptionModal;

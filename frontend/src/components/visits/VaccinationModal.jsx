import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as vaccinationsApi from "../../api/vaccinations.js";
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

const EMPTY = {
  vaccine_name: "",
  manufacturer: "",
  lot_number: "",
  serial_number: "",
  administered_at: new Date().toISOString().slice(0, 10),
  expiration_date: "",
  due_date: "",
  administered_by: "",
  notes: "",
  billing_quantity: 1,
  unit_price: "",
  is_taxable: false,
  tax_rate: 0,
  entered_in_error: false,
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

  // tabs: "new" | "existing"
  const [activeTab, setActiveTab] = useState("new");

  // ── new-vaccination form state ──
  const [form, setForm] = useState(EMPTY);
  const [vaccineMode, setVaccineMode] = useState("catalog");
  const [catalogDueIntervalDays, setCatalogDueIntervalDays] = useState(null);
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

  // ── existing-vaccinations state ──
  const [existing, setExisting] = useState([]);
  const [existingLoading, setExistingLoading] = useState(false);
  const [associating, setAssociating] = useState(null); // vax._id being linked

  // Load providers, locations, and patients once on mount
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

  // Show/hide + populate form; load existing vaccinations when opening
  useEffect(() => {
    if (show) {
      setApiError(null);
      setErrors({});
      setVaccineMode(item ? "manual" : "catalog");
      setCatalogDueIntervalDays(null);
      setActiveTab("new");
      setSelectedLocationId(
        item?.location_id ? String(item.location_id) : (locationId ?? ""),
      );
      setSelectedPatientId(item?.patient_id ? String(item.patient_id) : "");
      setSelectedClientId(item?.client_id ? String(item.client_id) : "");
      setForm(
        item
          ? {
              vaccine_name: item.vaccine_name ?? "",
              manufacturer: item.manufacturer ?? "",
              lot_number: item.lot_number ?? "",
              serial_number: item.serial_number ?? "",
              administered_at: item.administered_at
                ? new Date(item.administered_at).toISOString().slice(0, 10)
                : new Date().toISOString().slice(0, 10),
              expiration_date: item.expiration_date
                ? new Date(item.expiration_date).toISOString().slice(0, 10)
                : "",
              due_date: item.due_date
                ? new Date(item.due_date).toISOString().slice(0, 10)
                : "",
              administered_by: item.administered_by
                ? String(item.administered_by)
                : "",
              notes: item.notes ?? "",
              billing_quantity: item.billing_quantity ?? 1,
              unit_price: item.unit_price ?? "",
              is_taxable: item.is_taxable ?? false,
              tax_rate: item.tax_rate ?? 0,
              entered_in_error: item.status === "in error",
            }
          : EMPTY,
      );

      if (patientId) {
        setExistingLoading(true);
        vaccinationsApi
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

  // ── new-vaccination handlers ───────────────────────────────────────────────

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === "administered_at" && catalogDueIntervalDays) {
      const base = new Date(value);
      base.setDate(base.getDate() + catalogDueIntervalDays);
      setForm((f) => ({
        ...f,
        administered_at: value,
        due_date: value ? base.toISOString().split("T")[0] : f.due_date,
      }));
    } else {
      setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    }
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleVaccineChange = (text, entry) => {
    setCatalogDueIntervalDays(entry?.due_interval_days ?? null);
    setForm((f) => {
      const updates = { vaccine_name: text };
      if (entry) {
        if (!f.manufacturer && entry.vaccine_manufacturer)
          updates.manufacturer = entry.vaccine_manufacturer;
        if (entry.due_interval_days && f.administered_at) {
          const base = new Date(f.administered_at);
          base.setDate(base.getDate() + entry.due_interval_days);
          updates.due_date = base.toISOString().split("T")[0];
        }
        if (entry.amount != null) updates.unit_price = String(entry.amount);
        if (entry.tax_rate != null) {
          updates.tax_rate = entry.tax_rate;
          updates.is_taxable = entry.tax_rate > 0;
        }
      }
      return { ...f, ...updates };
    });
    if (errors.vaccine_name)
      setErrors((prev) => ({ ...prev, vaccine_name: undefined }));
  };

  const validate = () => {
    const errs = {};
    if (!patientId && !selectedPatientId)
      errs.patient_id = "Patient is required.";
    if (!locationId && !selectedLocationId)
      errs.location_id = "Location is required.";
    if (!form.vaccine_name.trim())
      errs.vaccine_name = "Vaccine name is required.";
    if (!form.administered_at)
      errs.administered_at = "Date administered is required.";
    if (
      form.expiration_date &&
      form.administered_at &&
      form.expiration_date < form.administered_at
    )
      errs.expiration_date =
        "Expiration date cannot be before the administered date.";
    if (
      form.due_date &&
      form.administered_at &&
      form.due_date < form.administered_at
    )
      errs.due_date = "Due date cannot be before the administered date.";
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
        vaccine_name: form.vaccine_name.trim(),
        administered_at: form.administered_at,
        manufacturer: form.manufacturer.trim() || undefined,
        lot_number: form.lot_number.trim() || undefined,
        serial_number: form.serial_number.trim() || undefined,
        expiration_date: form.expiration_date || undefined,
        due_date: form.due_date || undefined,
        administered_by: form.administered_by || undefined,
        notes: form.notes.trim() || undefined,
        billing_quantity: Number(form.billing_quantity) || 1,
        unit_price:
          form.unit_price !== "" ? Number(form.unit_price) : undefined,
        is_taxable: form.is_taxable,
        tax_rate: form.is_taxable ? Number(form.tax_rate) || 0 : 0,
        ...(item
          ? { status: form.entered_in_error ? "in error" : "recorded" }
          : {}),
      };
      const res = item
        ? await vaccinationsApi.update(item._id, payload)
        : await vaccinationsApi.create(payload);
      toast.success(item ? "Vaccination updated." : "Vaccination recorded.");
      onSaved(res.data);
    } catch {
      setApiError("Failed to save vaccination. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ── existing-vaccination handler ──────────────────────────────────────────

  const handleAssociate = async (vax) => {
    setAssociating(vax._id);
    try {
      const res = await vaccinationsApi.update(vax._id, { visit_id: visitId });
      toast.success("Vaccination associated with this visit.");
      onSaved(res.data);
    } catch {
      toast.error("Failed to associate vaccination.");
    } finally {
      setAssociating(null);
    }
  };

  const unlinked = existing.filter(
    (vax) => !visitId || String(vax.visit_id) !== String(visitId),
  );

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="vaccinationModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-lg modal-dialog-scrollable">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          {/* ── Modal header ── */}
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
                    New Vaccination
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

          {/* ── New Vaccination tab ── */}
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

                {/* Vaccine name — catalog / manual toggle */}
                <div className="mb-3">
                  <div
                    className="btn-group btn-group-sm mb-3"
                    role="group"
                    aria-label="Vaccine entry mode"
                  >
                    <button
                      type="button"
                      className={`btn ${vaccineMode === "catalog" ? "btn-secondary" : "btn-outline-secondary"}`}
                      onClick={() => setVaccineMode("catalog")}
                    >
                      <i className="bi bi-search me-1" aria-hidden="true" />
                      Search Catalog
                    </button>
                    <button
                      type="button"
                      className={`btn ${vaccineMode === "manual" ? "btn-secondary" : "btn-outline-secondary"}`}
                      onClick={() => setVaccineMode("manual")}
                    >
                      <i className="bi bi-pencil me-1" aria-hidden="true" />
                      Enter Manually
                    </button>
                  </div>

                  {vaccineMode === "catalog" ? (
                    <CodePicker
                      id="vaccine_name"
                      name="vaccine_name"
                      codeType="vaccine"
                      label="Vaccine Name"
                      required
                      placeholder="e.g. Rabies, DHPP, Bordetella"
                      maxLength={100}
                      value={form.vaccine_name}
                      onChange={handleVaccineChange}
                      error={errors.vaccine_name}
                    />
                  ) : (
                    <div>
                      <label htmlFor="vax-vaccine_name" className="form-label">
                        Vaccine Name{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id="vax-vaccine_name"
                        name="vaccine_name"
                        type="text"
                        className={`form-control${errors.vaccine_name ? " is-invalid" : ""}`}
                        value={form.vaccine_name}
                        onChange={handleChange}
                        maxLength={100}
                        placeholder="e.g. Rabies, DHPP, Bordetella"
                      />
                      {errors.vaccine_name && (
                        <div className="invalid-feedback">
                          {errors.vaccine_name}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="row g-3">
                  {/* Location — shown when not pre-supplied by a visit */}
                  {!locationId && (
                    <div className="col-12">
                      <label htmlFor="vax-location_id" className="form-label">
                        Location{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <select
                        id="vax-location_id"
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

                  {/* Date Administered */}
                  <div className="col-sm-6 col-md-4">
                    <DateInput
                      id="administered_at"
                      name="administered_at"
                      label="Date Administered"
                      required
                      value={form.administered_at}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "administered_at", value: val },
                        })
                      }
                      error={errors.administered_at}
                    />
                  </div>

                  {/* Expiration Date */}
                  <div className="col-sm-6 col-md-4">
                    <DateInput
                      id="expiration_date"
                      name="expiration_date"
                      label="Expiration Date"
                      value={form.expiration_date}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "expiration_date", value: val },
                        })
                      }
                      error={errors.expiration_date}
                    />
                  </div>

                  {/* Next Due Date */}
                  <div className="col-sm-6 col-md-4">
                    <DateInput
                      id="due_date"
                      name="due_date"
                      label="Next Due Date"
                      value={form.due_date}
                      onChange={(val) =>
                        handleChange({
                          target: { name: "due_date", value: val },
                        })
                      }
                      error={errors.due_date}
                    />
                  </div>

                  {/* Manufacturer */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="vax-manufacturer" className="form-label">
                      Manufacturer
                    </label>
                    <input
                      id="vax-manufacturer"
                      name="manufacturer"
                      type="text"
                      className="form-control"
                      value={form.manufacturer}
                      onChange={handleChange}
                      maxLength={100}
                    />
                  </div>

                  {/* Lot Number */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="vax-lot_number" className="form-label">
                      Lot Number
                    </label>
                    <input
                      id="vax-lot_number"
                      name="lot_number"
                      type="text"
                      className="form-control"
                      value={form.lot_number}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Serial Number */}
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="vax-serial_number" className="form-label">
                      Serial Number
                    </label>
                    <input
                      id="vax-serial_number"
                      name="serial_number"
                      type="text"
                      className="form-control"
                      value={form.serial_number}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Administered By */}
                  <div className="col-sm-6 col-md-6">
                    <ProviderPicker
                      id="administered_by"
                      label="Administered By"
                      value={form.administered_by}
                      onChange={(uid) =>
                        setForm((f) => ({ ...f, administered_by: uid }))
                      }
                      users={users}
                      persons={persons}
                    />
                  </div>

                  {/* Notes */}
                  <div className="col-12">
                    <label htmlFor="vax-notes" className="form-label">
                      Notes
                    </label>
                    <textarea
                      id="vax-notes"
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
                    <label
                      htmlFor="vax-billing_quantity"
                      className="form-label"
                    >
                      Billing Qty
                    </label>
                    <input
                      id="vax-billing_quantity"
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
                      id="vax-unit_price"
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
                        id="vax-is_taxable"
                        className="form-check-input"
                        checked={form.is_taxable}
                        onChange={handleChange}
                      />
                      <label
                        className="form-check-label"
                        htmlFor="vax-is_taxable"
                      >
                        Taxable
                      </label>
                    </div>
                  </div>
                  {form.is_taxable && (
                    <div className="col-sm-4">
                      <PercentInput
                        id="vax-tax_rate"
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

                {/* ── Entered in Error (edit mode only) ──────────── */}
                {item && (
                  <div className="mt-3">
                    <hr className="mb-2" />
                    <div className="form-check">
                      <input
                        type="checkbox"
                        id="vax-entered_in_error"
                        name="entered_in_error"
                        className="form-check-input"
                        checked={form.entered_in_error}
                        onChange={handleChange}
                      />
                      <label
                        className="form-check-label text-danger fw-semibold"
                        htmlFor="vax-entered_in_error"
                      >
                        This record was entered in error
                      </label>
                      <div className="form-text">
                        Marks this vaccine as erroneous — excludes it from the
                        health record and reverses any billing.
                      </div>
                    </div>
                  </div>
                )}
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
                    No unlinked vaccinations found for this patient.
                  </p>
                ) : (
                  <ul
                    className="list-group list-group-flush"
                    style={{ backgroundColor: "#fff", color: "#212529" }}
                  >
                    {unlinked.map((vax) => (
                      <li
                        key={vax._id}
                        className="list-group-item d-flex align-items-start justify-content-between gap-3 px-0 py-2"
                        style={{ backgroundColor: "#fff", color: "#212529" }}
                      >
                        <div className="min-w-0 flex-grow-1">
                          <div className="fw-semibold small">
                            {vax.vaccine_name}
                          </div>
                          <div className="small text-secondary">
                            {[
                              fmt(vax.administered_at),
                              vax.manufacturer,
                              vax.lot_number ? `Lot ${vax.lot_number}` : null,
                              vax.due_date ? `Due ${fmt(vax.due_date)}` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleAssociate(vax)}
                            disabled={associating === vax._id}
                          >
                            {associating === vax._id ? (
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

export default VaccinationModal;

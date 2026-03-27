import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as vaccinationsApi from "../../../api/vaccinations.js";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import PatientClientPicker from "../../../components/common/PatientClientPicker.jsx";
import CodePicker from "../../../components/common/CodePicker.jsx";
import DateInput from "../../../components/common/DateInput.jsx";
import ProviderPicker from "../../../components/common/ProviderPicker.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  patient_id: "",
  client_id: "",
  location_id: "",
  vaccine_name: "",
  administered_at: "",
  manufacturer: "",
  lot_number: "",
  serial_number: "",
  expiration_date: "",
  due_date: "",
  administered_by: "",
  notes: "",
};

const toDateInput = (d) => (d ? new Date(d).toISOString().split("T")[0] : "");

// ─── main page ────────────────────────────────────────────────────────────────

const VaccinationFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState(EMPTY_FORM);
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [vaccineMode, setVaccineMode] = useState("catalog");
  const [catalogDueIntervalDays, setCatalogDueIntervalDays] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const calls = [
          patientsApi.getAll(),
          locationsApi.getAll(),
          personsApi.getAll(),
          clientsApi.getAll(),
          usersApi.getAll(),
        ];
        if (!isNew) calls.push(vaccinationsApi.getById(id));

        const results = await Promise.all(calls);
        if (cancelled) return;

        const rawPatients = results[0].data ?? [];
        setPatients(
          rawPatients.filter((p) => p.is_active !== false && !p.is_deceased),
        );
        setLocations(
          (results[1].data ?? []).filter((l) => l.is_active !== false),
        );
        setPersons(results[2].data ?? []);
        setClients(
          (results[3].data ?? []).filter((c) => c.is_active !== false),
        );
        setUsers(results[4].data ?? []);

        if (!isNew) {
          const v = results[5].data;
          const ownerPatient = rawPatients.find(
            (p) => String(p._id) === String(v.patient_id),
          );
          setForm({
            patient_id: v.patient_id ? String(v.patient_id) : "",
            client_id: ownerPatient?.primary_client_id
              ? String(ownerPatient.primary_client_id)
              : "",
            location_id: v.location_id ? String(v.location_id) : "",
            vaccine_name: v.vaccine_name ?? "",
            administered_at: toDateInput(v.administered_at),
            manufacturer: v.manufacturer ?? "",
            lot_number: v.lot_number ?? "",
            serial_number: v.serial_number ?? "",
            expiration_date: toDateInput(v.expiration_date),
            due_date: toDateInput(v.due_date),
            administered_by: v.administered_by ? String(v.administered_by) : "",
            notes: v.notes ?? "",
          });
        }
      } catch {
        if (!cancelled) setApiError("Failed to load form data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  // ── form logic ────────────────────────────────────────────────────────────

  const validate = () => {
    const errs = {};
    if (!form.patient_id) errs.patient_id = "Patient is required.";
    if (!form.location_id) errs.location_id = "Location is required.";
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

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "administered_at" && catalogDueIntervalDays) {
      const base = new Date(value);
      base.setDate(base.getDate() + catalogDueIntervalDays);
      setForm((f) => ({
        ...f,
        administered_at: value,
        due_date: value ? base.toISOString().split("T")[0] : f.due_date,
      }));
    } else {
      setForm((f) => ({ ...f, [name]: value }));
    }
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      const firstKey = Object.keys(errs)[0];
      document
        .getElementById(firstKey)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSaving(true);
    setApiError(null);
    try {
      const payload = {
        patient_id: form.patient_id,
        location_id: form.location_id,
        vaccine_name: form.vaccine_name.trim(),
        administered_at: form.administered_at,
      };

      if (form.manufacturer.trim())
        payload.manufacturer = form.manufacturer.trim();
      else if (!isNew) payload.manufacturer = null;

      if (form.lot_number.trim()) payload.lot_number = form.lot_number.trim();
      else if (!isNew) payload.lot_number = null;

      if (form.serial_number.trim())
        payload.serial_number = form.serial_number.trim();
      else if (!isNew) payload.serial_number = null;

      payload.expiration_date = form.expiration_date || null;
      payload.due_date = form.due_date || null;

      if (form.administered_by) payload.administered_by = form.administered_by;
      else if (!isNew) payload.administered_by = null;

      if (form.notes.trim()) payload.notes = form.notes.trim();
      else if (!isNew) payload.notes = null;

      if (isNew) {
        await vaccinationsApi.create(payload);
      } else {
        await vaccinationsApi.update(id, payload);
      }

      toast.success(isNew ? "Vaccination recorded." : "Vaccination saved.");
      navigate("/admin/vaccinations");
    } catch (err) {
      setApiError(
        err?.response?.data?.message ?? "Failed to save vaccination.",
      );
      setSaving(false);
    }
  };

  const handleDelete = () => {
    setConfirm({
      title: "Delete Vaccination Record",
      message: `Permanently delete the "${form.vaccine_name}" record? This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        setConfirm(null);
        setDeleting(true);
        try {
          await vaccinationsApi.remove(id);
          toast.success("Vaccination record deleted.");
          navigate("/admin/vaccinations");
        } catch (err) {
          toast.error(
            err?.response?.data?.message ?? "Failed to delete vaccination.",
          );
          setDeleting(false);
        }
      },
    });
  };

  const title = isNew ? "Record Vaccination" : "Edit Vaccination";

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center gap-2 mb-4 flex-wrap">
        <Link
          to="/admin/vaccinations"
          className="btn btn-sm btn-outline-secondary"
        >
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Back
        </Link>
        <h1 className="h3 mb-0">{title}</h1>
      </div>

      {apiError && (
        <div className="alert alert-danger" role="alert">
          <i
            className="bi bi-exclamation-triangle-fill me-2"
            aria-hidden="true"
          />
          {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="row g-4">
          {/* ── Patient & Client ──────────────────────────────── */}
          <PatientClientPicker
            patients={patients}
            clients={clients}
            patientId={form.patient_id}
            clientId={form.client_id}
            onChange={({ patient_id, client_id }) => {
              setForm((f) => ({ ...f, patient_id, client_id }));
              if (errors.patient_id)
                setErrors((e) => ({ ...e, patient_id: undefined }));
            }}
            errors={errors}
            locked={!isNew}
          />

          {/* ── Vaccination Details ───────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Vaccination Details</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-12">
                    {/* mode toggle */}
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
                        onChange={(text, entry) => {
                          setCatalogDueIntervalDays(
                            entry?.due_interval_days ?? null,
                          );
                          setForm((f) => {
                            const updates = { ...f, vaccine_name: text };
                            if (entry) {
                              if (
                                !f.manufacturer &&
                                entry.vaccine_manufacturer
                              ) {
                                updates.manufacturer =
                                  entry.vaccine_manufacturer;
                              }
                              if (
                                entry.due_interval_days &&
                                f.administered_at
                              ) {
                                const base = new Date(f.administered_at);
                                base.setDate(
                                  base.getDate() + entry.due_interval_days,
                                );
                                updates.due_date = base
                                  .toISOString()
                                  .split("T")[0];
                              }
                            }
                            return updates;
                          });
                          if (errors.vaccine_name)
                            setErrors((e) => ({
                              ...e,
                              vaccine_name: undefined,
                            }));
                        }}
                        error={errors.vaccine_name}
                      />
                    ) : (
                      <div>
                        <label htmlFor="vaccine_name" className="form-label">
                          Vaccine Name{" "}
                          <span className="text-danger" aria-hidden="true">
                            *
                          </span>
                        </label>
                        <input
                          id="vaccine_name"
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

                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="location_id" className="form-label">
                      Location{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <select
                      id="location_id"
                      name="location_id"
                      className={`form-select${errors.location_id ? " is-invalid" : ""}`}
                      value={form.location_id}
                      onChange={handleChange}
                    >
                      <option value="">Select location…</option>
                      {locations.map((l) => (
                        <option key={l._id} value={l._id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                    {errors.location_id && (
                      <div className="invalid-feedback">
                        {errors.location_id}
                      </div>
                    )}
                  </div>

                  <div className="col-sm-6 col-md-3">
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
                </div>
              </div>
            </div>
          </div>

          {/* ── Vaccine Information ───────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Vaccine Information</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="manufacturer" className="form-label">
                      Manufacturer
                    </label>
                    <input
                      id="manufacturer"
                      name="manufacturer"
                      type="text"
                      className="form-control"
                      value={form.manufacturer}
                      onChange={handleChange}
                      maxLength={100}
                    />
                  </div>

                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="lot_number" className="form-label">
                      Lot Number
                    </label>
                    <input
                      id="lot_number"
                      name="lot_number"
                      type="text"
                      className="form-control"
                      value={form.lot_number}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="col-sm-6 col-md-3">
                    <label htmlFor="serial_number" className="form-label">
                      Serial Number
                    </label>
                    <input
                      id="serial_number"
                      name="serial_number"
                      type="text"
                      className="form-control"
                      value={form.serial_number}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="col-sm-6 col-md-3">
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
                </div>
              </div>
            </div>
          </div>

          {/* ── Schedule & Notes ──────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Schedule & Notes</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6 col-md-3">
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

                  <div className="col-sm-6 col-md-4">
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

                  <div className="col-12">
                    <label htmlFor="notes" className="form-label">
                      Notes
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      rows={3}
                      className="form-control"
                      value={form.notes}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Submit ────────────────────────────────────────── */}
          <div className="col-12 d-flex justify-content-between gap-2">
            <div>
              {!isNew && (
                <button
                  type="button"
                  className="btn btn-outline-danger"
                  onClick={handleDelete}
                  disabled={saving || deleting}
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
                    "Delete"
                  )}
                </button>
              )}
            </div>
            <div className="d-flex gap-2">
              <Link
                to="/admin/vaccinations"
                className="btn btn-outline-secondary"
                tabIndex={saving ? -1 : 0}
              >
                Cancel
              </Link>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || deleting}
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
                  "Record Vaccination"
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* ── confirmation modal ────────────────────────────────── */}
      {confirm && (
        <ConfirmModal
          show={!!confirm}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
};

export default VaccinationFormPage;

import { useState, useEffect, useMemo } from "react";
import {
  useParams,
  useNavigate,
  Link,
  useSearchParams,
} from "react-router-dom";
import { toast } from "react-toastify";
import * as appointmentsApi from "../../../api/appointments.js";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  patient_id: "",
  client_id: "",
  location_id: "",
  provider_id: "",
  scheduled_at: "",
  duration_minutes: 30,
  appointment_type: "",
  status: "scheduled",
  reason: "",
  notes: "",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const toInputDateTime = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// ─── main page ────────────────────────────────────────────────────────────────

const AppointmentFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNew = !id;
  const prefillDate = searchParams.get("date"); // "YYYY-MM-DD"
  const prefillTime = searchParams.get("time"); // "HH:MM"

  // ── reference data ────────────────────────────────────────────────────────
  const [patients, setPatients] = useState([]);
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);
  const [refLoading, setRefLoading] = useState(true);

  // ── form state ────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    scheduled_at: prefillDate ? `${prefillDate}T${prefillTime ?? "09:00"}` : "",
  });
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  // ── patient/client search state ───────────────────────────────────────────
  const [searchMode, setSearchMode] = useState("patient"); // 'patient' | 'client'
  const [patientQuery, setPatientQuery] = useState("");
  const [clientQuery, setClientQuery] = useState("");
  const [patientOpen, setPatientOpen] = useState(false);
  const [clientOpen, setClientOpen] = useState(false);
  const [pickedClient, setPickedClient] = useState(null); // client chosen before picking their patient

  // ── provider search state ─────────────────────────────────────────────────
  const [providerQuery, setProviderQuery] = useState("");
  const [providerOpen, setProviderOpen] = useState(false);

  // ── load reference data ───────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [patientRes, clientRes, locationRes, userRes, personRes] = await Promise.all(
          [
            patientsApi.getAll(),
            clientsApi.getAll(),
            locationsApi.getAll(),
            usersApi.getAll(),
            personsApi.getAll(),
          ],
        );
        if (cancelled) return;
        setPatients(patientRes.data ?? []);
        setClients(clientRes.data ?? []);
        setLocations(locationRes.data ?? []);
        setUsers(userRes.data ?? []);
        setPersons(personRes.data ?? []);
      } catch {
        if (!cancelled) setApiError("Failed to load form data.");
      } finally {
        if (!cancelled) setRefLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── load appointment (edit mode) ──────────────────────────────────────────
  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await appointmentsApi.getById(id);
        if (cancelled) return;
        const a = res.data;
        setForm({
          patient_id: a.patient_id ?? "",
          client_id: a.client_id ?? "",
          location_id: a.location_id ?? "",
          provider_id: a.provider_id ?? "",
          scheduled_at: toInputDateTime(a.scheduled_at),
          duration_minutes: a.duration_minutes ?? 30,
          appointment_type: a.appointment_type ?? "",
          status: a.status ?? "scheduled",
          reason: a.reason ?? "",
          notes: a.notes ?? "",
        });
      } catch {
        if (!cancelled) setApiError("Failed to load appointment.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  // ── initialise providerQuery label once ref data is ready (edit mode) ──────
  useEffect(() => {
    if (!form.provider_id || persons.length === 0) return;
    const person = persons.find((p) => String(p.user_id) === String(form.provider_id));
    if (person) setProviderQuery(person.display_name ?? person.full_name ?? "");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.provider_id, persons]);

  // ── derived lists ─────────────────────────────────────────────────────────
  const activePatients = patients.filter(
    (p) => p.is_active !== false && !p.is_deceased,
  );
  const activeClients = clients.filter((c) => c.is_active !== false);
  const activeLocations = locations.filter((l) => l.is_active !== false);
  const providerUsers = useMemo(() => {
    const providerPersonUserIds = new Set(
      persons
        .filter((p) => ["veterinarian", "vet tech"].includes(p.staff_role))
        .map((p) => String(p.user_id)),
    );
    return users.filter(
      (u) => providerPersonUserIds.has(String(u._id)) && u.is_active !== false,
    );
  }, [users, persons]);

  // ── search-derived lists ──────────────────────────────────────────────────
  const selectedPatient =
    patients.find((p) => p._id === form.patient_id) ?? null;
  const selectedClient = clients.find((c) => c._id === form.client_id) ?? null;

  const filteredPatients = useMemo(() => {
    const q = patientQuery.trim().toLowerCase();
    const base = q
      ? activePatients.filter((p) => p.name.toLowerCase().includes(q))
      : activePatients;
    return base.slice(0, 10);
  }, [activePatients, patientQuery]);

  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    const base = q
      ? activeClients.filter((c) =>
          `${c.first_name} ${c.last_name} ${c.email ?? ""} ${c.phone ?? ""}`
            .toLowerCase()
            .includes(q),
        )
      : activeClients;
    return base.slice(0, 10);
  }, [activeClients, clientQuery]);

  const clientPatients = useMemo(
    () =>
      pickedClient
        ? activePatients.filter(
            (p) =>
              String(p.primary_client_id) === String(pickedClient._id) ||
              (p.additional_client_ids ?? []).some(
                (id) => String(id) === String(pickedClient._id),
              ),
          )
        : [],
    [activePatients, pickedClient],
  );

  // person lookup: user_id -> person record (for display names)
  const personByUserId = useMemo(
    () => new Map(persons.map((p) => [String(p.user_id), p])),
    [persons],
  );

  const filteredProviders = useMemo(() => {
    const q = providerQuery.trim().toLowerCase();
    const base = q
      ? providerUsers.filter((u) => {
          const person = personByUserId.get(String(u._id));
          const name = person?.display_name ?? person?.full_name ?? u.email;
          return name.toLowerCase().includes(q);
        })
      : providerUsers;
    return base.slice(0, 10);
  }, [providerUsers, providerQuery, personByUserId]);

  // ── patient/client selection handlers ──────────────────────────────────────
  const selectPatient = (patient) => {
    setForm((f) => ({
      ...f,
      patient_id: patient._id,
      client_id: String(patient.primary_client_id ?? ""),
    }));
    setPatientQuery("");
    setPatientOpen(false);
    setPickedClient(null);
    setErrors((e) => ({ ...e, patient_id: undefined, client_id: undefined }));
  };

  const selectClient = (client) => {
    setPickedClient(client);
    setClientQuery(`${client.first_name} ${client.last_name}`);
    setClientOpen(false);
  };

  const selectPatientFromClient = (patient) => {
    setForm((f) => ({
      ...f,
      patient_id: patient._id,
      client_id: pickedClient._id,
    }));
    setPickedClient(null);
    setErrors((e) => ({ ...e, patient_id: undefined, client_id: undefined }));
  };

  const clearPatientSelection = () => {
    setForm((f) => ({ ...f, patient_id: "", client_id: "" }));
    setPatientQuery("");
    setClientQuery("");
    setPickedClient(null);
  };

  // ── form logic ────────────────────────────────────────────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validate = () => {
    const errs = {};
    if (!form.patient_id) errs.patient_id = "Patient is required.";
    if (!form.client_id) errs.client_id = "Client is required.";
    if (!form.location_id) errs.location_id = "Location is required.";
    if (!form.scheduled_at) errs.scheduled_at = "Date and time are required.";
    return errs;
  };

  const handleDelete = () => {
    setConfirm({
      title: "Delete Appointment",
      message: "Are you sure you want to permanently delete this appointment? This cannot be undone.",
      confirmLabel: "Delete",
      variant: "danger",
      onConfirm: async () => {
        setDeleting(true);
        setConfirm(null);
        try {
          await appointmentsApi.remove(id);
          toast.success("Appointment deleted.");
          navigate("/admin/appointments");
        } catch (err) {
          setApiError(err?.response?.data?.message ?? "Failed to delete appointment.");
          setDeleting(false);
        }
      },
    });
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
        ...form,
        duration_minutes: Number(form.duration_minutes) || 30,
        // datetime-local input gives a no-timezone string; the browser treats it
        // as local time, so converting via Date → toISOString() yields correct UTC.
        scheduled_at: new Date(form.scheduled_at).toISOString(),
      };
      // Optional fields
      const optionalFields = [
        "provider_id",
        "appointment_type",
        "reason",
        "notes",
      ];
      for (const field of optionalFields) {
        if (!payload[field]) {
          if (isNew) delete payload[field];
          else payload[field] = null;
        }
      }
      // Status is set by default on create; only include on edit
      if (isNew) delete payload.status;

      if (isNew) {
        await appointmentsApi.create(payload);
      } else {
        await appointmentsApi.update(id, payload);
      }
      toast.success(isNew ? "Appointment created." : "Appointment saved.");
      navigate("/admin/appointments");
    } catch (err) {
      setApiError(
        err?.response?.data?.message ?? "Failed to save appointment.",
      );
      setSaving(false);
    }
  };

  const title = isNew ? "Schedule Appointment" : "Edit Appointment";

  if (loading || refLoading) {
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
          to="/admin/appointments"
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
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Patient & Client</div>
              <div className="card-body">
                {form.patient_id ? (
                  /* ── Selected display ──────────────────────────────── */
                  <div className="d-flex align-items-start justify-content-between gap-3">
                    <div>
                      <div className="fw-semibold">
                        {selectedPatient?.name ?? "Unknown patient"}
                        {selectedPatient?.species && (
                          <span className="badge bg-secondary ms-2 fw-normal text-capitalize">
                            {selectedPatient.species}
                          </span>
                        )}
                        {selectedPatient?.breed && (
                          <span className="text-muted small ms-2">
                            · {selectedPatient.breed}
                          </span>
                        )}
                      </div>
                      {selectedClient && (
                        <div className="text-muted small mt-1">
                          <i className="bi bi-person me-1" aria-hidden="true" />
                          {selectedClient.first_name} {selectedClient.last_name}
                          {selectedClient.email && (
                            <span className="ms-1">
                              · {selectedClient.email}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    {isNew ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary flex-shrink-0"
                        onClick={clearPatientSelection}
                      >
                        Change
                      </button>
                    ) : (
                      <span className="text-muted small flex-shrink-0" title="Patient cannot be changed on an existing appointment. Delete and recreate the appointment to assign a different patient.">
                        <i className="bi bi-lock me-1" aria-hidden="true" />
                        Locked
                      </span>
                    )}
                  </div>
                ) : (
                  /* ── Search UI ─────────────────────────────────────── */
                  <div>
                    {/* mode toggle */}
                    <div
                      className="btn-group btn-group-sm mb-3"
                      role="group"
                      aria-label="Patient search mode"
                    >
                      <button
                        type="button"
                        className={`btn ${searchMode === "patient" ? "btn-secondary" : "btn-outline-secondary"}`}
                        onClick={() => {
                          setSearchMode("patient");
                          setPickedClient(null);
                          setClientQuery("");
                          setPatientOpen(false);
                        }}
                      >
                        <i className="bi bi-search me-1" aria-hidden="true" />
                        Find by Patient
                      </button>
                      <button
                        type="button"
                        className={`btn ${searchMode === "client" ? "btn-secondary" : "btn-outline-secondary"}`}
                        onClick={() => {
                          setSearchMode("client");
                          setPatientQuery("");
                          setPatientOpen(false);
                        }}
                      >
                        <i className="bi bi-person me-1" aria-hidden="true" />
                        Find by Client
                      </button>
                    </div>

                    {/* ── by patient ──────────────────────────────────── */}
                    {searchMode === "patient" && (
                      <div style={{ position: "relative" }}>
                        <label htmlFor="patient_id" className="form-label">
                          Patient name{" "}
                          <span className="text-danger" aria-hidden="true">
                            *
                          </span>
                        </label>
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-search" aria-hidden="true" />
                          </span>
                          <input
                            id="patient_id"
                            type="text"
                            className={`form-control${errors.patient_id ? " is-invalid" : ""}`}
                            placeholder="Type to search patients…"
                            value={patientQuery}
                            onChange={(e) => {
                              setPatientQuery(e.target.value);
                              setPatientOpen(true);
                            }}
                            onFocus={() => setPatientOpen(true)}
                            onBlur={() =>
                              setTimeout(() => setPatientOpen(false), 150)
                            }
                            autoComplete="off"
                          />
                          {errors.patient_id && (
                            <div className="invalid-feedback">
                              {errors.patient_id}
                            </div>
                          )}
                        </div>
                        {patientOpen &&
                          (filteredPatients.length > 0 ? (
                            <ul
                              className="list-group shadow"
                              style={{
                                position: "absolute",
                                zIndex: 20,
                                width: "100%",
                                maxHeight: 260,
                                overflowY: "auto",
                                backgroundColor: "#ffffff",
                              }}
                            >
                              {filteredPatients.map((p) => {
                                const owner = clients.find(
                                  (c) =>
                                    String(c._id) ===
                                    String(p.primary_client_id),
                                );
                                return (
                                  <li
                                    key={p._id}
                                    className="list-group-item list-group-item-action py-2"
                                    style={{ cursor: "pointer", backgroundColor: "#ffffff", color: "#2a2a45" }}
                                    onMouseDown={() => selectPatient(p)}
                                  >
                                    <div>
                                      <span className="fw-semibold">
                                        {p.name}
                                      </span>
                                      {p.species && (
                                        <span className="badge bg-secondary ms-2 fw-normal text-capitalize">
                                          {p.species}
                                        </span>
                                      )}
                                      {p.breed && (
                                        <span className="text-muted small ms-2">
                                          · {p.breed}
                                        </span>
                                      )}
                                    </div>
                                    {owner && (
                                      <div className="text-muted small">
                                        <i
                                          className="bi bi-person me-1"
                                          aria-hidden="true"
                                        />
                                        {owner.first_name} {owner.last_name}
                                      </div>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          ) : patientQuery.trim() ? (
                            <div
                              className="border rounded p-2 small shadow"
                              style={{
                                position: "absolute",
                                zIndex: 20,
                                width: "100%",
                                backgroundColor: "#ffffff",
                                color: "#6c757d",
                              }}
                            >
                              No patients match &ldquo;{patientQuery}&rdquo;.
                            </div>
                          ) : null)}
                      </div>
                    )}

                    {/* ── by client ───────────────────────────────────── */}
                    {searchMode === "client" && (
                      <div>
                        <div style={{ position: "relative" }}>
                          <label htmlFor="client_search" className="form-label">
                            Client name{" "}
                            <span className="text-danger" aria-hidden="true">
                              *
                            </span>
                          </label>
                          <div className="input-group">
                            <span className="input-group-text">
                              <i className="bi bi-search" aria-hidden="true" />
                            </span>
                            <input
                              id="client_search"
                              type="text"
                              className="form-control"
                              placeholder="Type to search clients…"
                              value={clientQuery}
                              onChange={(e) => {
                                setClientQuery(e.target.value);
                                setClientOpen(true);
                                setPickedClient(null);
                              }}
                              onFocus={() => setClientOpen(true)}
                              onBlur={() =>
                                setTimeout(() => setClientOpen(false), 150)
                              }
                              autoComplete="off"
                            />
                          </div>
                          {clientOpen &&
                            (filteredClients.length > 0 ? (
                              <ul
                                className="list-group shadow"
                                style={{
                                  position: "absolute",
                                  zIndex: 20,
                                  width: "100%",
                                  maxHeight: 220,
                                  overflowY: "auto",
                                  backgroundColor: "#ffffff",
                                }}
                              >
                                {filteredClients.map((c) => (
                                  <li
                                    key={c._id}
                                    className="list-group-item list-group-item-action py-2"
                                    style={{ cursor: "pointer", backgroundColor: "#ffffff", color: "#2a2a45" }}
                                    onMouseDown={() => selectClient(c)}
                                  >
                                    <span className="fw-semibold">
                                      {c.first_name} {c.last_name}
                                    </span>
                                    {c.email && (
                                      <span className="text-muted small ms-2">
                                        {c.email}
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ) : clientQuery.trim() ? (
                              <div
                                className="border rounded p-2 small shadow"
                                style={{
                                  position: "absolute",
                                  zIndex: 20,
                                  width: "100%",
                                  backgroundColor: "#ffffff",
                                  color: "#6c757d",
                                }}
                              >
                                No clients match &ldquo;{clientQuery}&rdquo;.
                              </div>
                            ) : null)}
                        </div>

                        {pickedClient && (
                          <div className="mt-3">
                            <div className="form-label fw-semibold mb-2">
                              Select a patient for {pickedClient.first_name}{" "}
                              {pickedClient.last_name}:
                            </div>
                            {clientPatients.length === 0 ? (
                              <p className="text-muted small mb-0">
                                No active patients linked to this client.
                              </p>
                            ) : (
                              <div className="d-flex flex-wrap gap-2">
                                {clientPatients.map((p) => (
                                  <button
                                    key={p._id}
                                    type="button"
                                    className="btn btn-sm btn-outline-secondary"
                                    onClick={() => selectPatientFromClient(p)}
                                  >
                                    {p.name}
                                    {p.species && (
                                      <span className="badge bg-secondary ms-1 fw-normal text-capitalize">
                                        {p.species}
                                      </span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {errors.patient_id && (
                          <div className="text-danger small mt-2">
                            {errors.patient_id}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── Scheduling ────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Scheduling</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="scheduled_at" className="form-label">
                      Date & Time{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="scheduled_at"
                      name="scheduled_at"
                      type="datetime-local"
                      className={`form-control${errors.scheduled_at ? " is-invalid" : ""}`}
                      value={form.scheduled_at}
                      onChange={handleChange}
                    />
                    {errors.scheduled_at && (
                      <div className="invalid-feedback">
                        {errors.scheduled_at}
                      </div>
                    )}
                  </div>
                  <div className="col-6 col-md-2">
                    <label htmlFor="duration_minutes" className="form-label">
                      Duration (min)
                    </label>
                    <input
                      id="duration_minutes"
                      name="duration_minutes"
                      type="number"
                      className="form-control"
                      value={form.duration_minutes}
                      onChange={handleChange}
                      min={5}
                      max={480}
                      step={5}
                    />
                  </div>
                  <div className="col-sm-6 col-md-6">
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
                      {activeLocations.map((l) => (
                        <option key={l._id} value={l._id}>
                          {l.name}
                          {l.city ? ` — ${l.city}` : ""}
                        </option>
                      ))}
                    </select>
                    {errors.location_id && (
                      <div className="invalid-feedback">
                        {errors.location_id}
                      </div>
                    )}
                  </div>
                  <div className="col-sm-6">
                    <label htmlFor="provider_id" className="form-label">
                      Provider
                    </label>
                    {/* selected state */}
                    {form.provider_id ? (
                      <div
                        className="d-flex align-items-center justify-content-between px-3 py-2 rounded border"
                        style={{ backgroundColor: "#ffffff", color: "#2a2a45", minHeight: "38px" }}
                      >
                        <span className="fw-medium">
                          <i className="bi bi-person-check me-2 text-primary" aria-hidden="true" />
                          {providerQuery}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-link p-0 ms-2 text-muted"
                          style={{ fontSize: "0.8rem" }}
                          onClick={() => {
                            setForm((f) => ({ ...f, provider_id: "" }));
                            setProviderQuery("");
                            setTimeout(() => document.getElementById("provider_id")?.focus(), 0);
                          }}
                        >
                          Change
                        </button>
                      </div>
                    ) : (
                      <div style={{ position: "relative" }}>
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-search" aria-hidden="true" />
                          </span>
                          <input
                            id="provider_id"
                            type="text"
                            className="form-control"
                            placeholder="Type to search providers…"
                            value={providerQuery}
                            onChange={(e) => {
                              setProviderQuery(e.target.value);
                              setProviderOpen(true);
                              setForm((f) => ({ ...f, provider_id: "" }));
                            }}
                            onFocus={() => setProviderOpen(true)}
                            onBlur={() => setTimeout(() => setProviderOpen(false), 150)}
                            autoComplete="off"
                          />
                        </div>
                        {providerOpen &&
                          (filteredProviders.length > 0 ? (
                            <ul
                              className="list-group shadow"
                              style={{
                                position: "absolute",
                                zIndex: 20,
                                width: "100%",
                                maxHeight: 260,
                                overflowY: "auto",
                                backgroundColor: "#ffffff",
                              }}
                            >
                              {filteredProviders.map((u) => {
                                const person = personByUserId.get(String(u._id));
                                const name = person?.display_name ?? person?.full_name ?? u.email;
                                return (
                                  <li
                                    key={u._id}
                                    className="list-group-item list-group-item-action py-2"
                                    style={{ cursor: "pointer", backgroundColor: "#ffffff", color: "#2a2a45" }}
                                    onMouseDown={() => {
                                      setForm((f) => ({ ...f, provider_id: u._id }));
                                      setProviderQuery(name);
                                      setProviderOpen(false);
                                    }}
                                  >
                                    <span className="fw-semibold">{name}</span>
                                    <span className="badge bg-secondary ms-2 fw-normal text-capitalize">
                                      {person?.staff_role ?? ""}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          ) : providerQuery.trim() ? (
                            <div
                              className="border rounded p-2 small shadow"
                              style={{
                                position: "absolute",
                                zIndex: 20,
                                width: "100%",
                                backgroundColor: "#ffffff",
                                color: "#6c757d",
                              }}
                            >
                              No providers match &ldquo;{providerQuery}&rdquo;.
                            </div>
                          ) : null)}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Details ───────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Details</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <label htmlFor="appointment_type" className="form-label">
                      Type
                    </label>
                    <select
                      id="appointment_type"
                      name="appointment_type"
                      className="form-select"
                      value={form.appointment_type}
                      onChange={handleChange}
                    >
                      <option value="">Select type…</option>
                      <option value="wellness">Wellness</option>
                      <option value="sick">Sick</option>
                      <option value="surgery">Surgery</option>
                      <option value="dental">Dental</option>
                      <option value="follow-up">Follow-up</option>
                      <option value="vaccine">Vaccine</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  {!isNew && (
                    <div className="col-sm-6">
                      <label htmlFor="status" className="form-label">
                        Status
                      </label>
                      <select
                        id="status"
                        name="status"
                        className="form-select"
                        value={form.status}
                        onChange={handleChange}
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="checked-in">Checked In</option>
                        <option value="in-progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="no-show">No Show</option>
                      </select>
                    </div>
                  )}
                  <div className="col-12">
                    <label htmlFor="reason" className="form-label">
                      Reason / Chief Complaint
                    </label>
                    <input
                      id="reason"
                      name="reason"
                      type="text"
                      className="form-control"
                      value={form.reason}
                      onChange={handleChange}
                      maxLength={500}
                      placeholder="e.g. Annual checkup, vomiting for 2 days…"
                    />
                  </div>
                  <div className="col-12">
                    <label htmlFor="notes" className="form-label">
                      Internal Notes
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      className="form-control"
                      rows={3}
                      value={form.notes}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Submit ────────────────────────────────────────── */}
          <div className="col-12 d-flex justify-content-end gap-2">
            {!isNew && (
              <button
                type="button"
                className="btn btn-outline-danger me-auto"
                onClick={handleDelete}
                disabled={deleting || saving}
              >
                {deleting ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                    Deleting…
                  </>
                ) : (
                  <>
                    <i className="bi bi-trash me-1" aria-hidden="true" />
                    Delete
                  </>
                )}
              </button>
            )}
            <Link
              to="/admin/appointments"
              className="btn btn-outline-secondary"
            >
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    aria-hidden="true"
                  />
                  Saving…
                </>
              ) : isNew ? (
                "Schedule Appointment"
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
        </div>
      </form>

      {confirm && (
        <ConfirmModal
          show={!!confirm}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant ?? "danger"}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
};

export default AppointmentFormPage;

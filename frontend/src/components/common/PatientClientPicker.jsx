import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import PatientCard from "./PatientCard.jsx";

/**
 * PatientClientPicker — combined patient + client search card.
 *
 * Renders the full "Patient & Client" Bootstrap card (including the col/card
 * wrapper) with "Find by Patient" / "Find by Client" toggle search UI and a
 * selected-state display.  All search state is fully self-contained.
 *
 * Props:
 *   patients  {Array}    – full list of patient objects
 *   clients   {Array}    – full list of client objects
 *   patientId {string}   – controlled selected patient ID
 *   clientId  {string}   – controlled selected client ID (pass "" if not tracking)
 *   onChange  {Function} – ({ patient_id, client_id }) => void
 *   errors    {Object}   – { patient_id?: string, client_id?: string }
 *   locked    {boolean}  – when true renders a read-only patient summary card
 *                          instead of the search UI (use on edit pages)
 */
const PatientClientPicker = ({
  patients = [],
  clients = [],
  patientId = "",
  clientId = "",
  onChange,
  errors = {},
  locked = false,
}) => {
  const [searchMode, setSearchMode] = useState("patient");
  const [patientQuery, setPatientQuery] = useState("");
  const [clientQuery, setClientQuery] = useState("");
  const [patientOpen, setPatientOpen] = useState(false);
  const [clientOpen, setClientOpen] = useState(false);
  const [pickedClient, setPickedClient] = useState(null);

  const activePatients = patients.filter(
    (p) => p.is_active !== false && !p.is_deceased,
  );
  const activeClients = clients.filter((c) => c.is_active !== false);

  const selectedPatient = patients.find((p) => p._id === patientId) ?? null;
  const selectedClient = clients.find((c) => c._id === clientId) ?? null;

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
                (cid) => String(cid) === String(pickedClient._id),
              ),
          )
        : [],
    [activePatients, pickedClient],
  );

  const handleSelectPatient = (patient) => {
    onChange({
      patient_id: patient._id,
      client_id: String(patient.primary_client_id ?? ""),
    });
    setPatientQuery("");
    setPatientOpen(false);
    setPickedClient(null);
  };

  const handleSelectClient = (client) => {
    setPickedClient(client);
    setClientQuery(`${client.first_name} ${client.last_name}`);
    setClientOpen(false);
  };

  const handleSelectPatientFromClient = (patient) => {
    onChange({
      patient_id: patient._id,
      client_id: pickedClient._id,
    });
    setPickedClient(null);
  };

  const handleClear = () => {
    onChange({ patient_id: "", client_id: "" });
    setPatientQuery("");
    setClientQuery("");
    setPickedClient(null);
  };

  // ── locked / read-only mode ───────────────────────────────────────────────
  if (locked) {
    const primaryClient = selectedClient
      ? {
          _id: selectedClient._id,
          name: `${selectedClient.first_name} ${selectedClient.last_name}`,
        }
      : null;
    return (
      <div className="col-12">
        <PatientCard
          patient={selectedPatient ?? { name: "Unknown patient" }}
          primaryClient={primaryClient}
          className="mb-0"
        />
      </div>
    );
  }

  return (
    <div className="col-12">
      <div className="card">
        <div className="card-header fw-semibold">Patient & Client</div>
        <div className="card-body">
          {patientId ? (
            /* ── Selected display ──────────────────────────────── */
            <div className="d-flex align-items-start justify-content-between gap-3">
              <div className="d-flex align-items-center gap-2">
                {/* Patient photo circle */}
                <div
                  className="rounded-circle flex-shrink-0 overflow-hidden d-flex align-items-center justify-content-center"
                  style={{
                    width: 40,
                    height: 40,
                    background: selectedPatient?.photo_url
                      ? "transparent"
                      : "rgba(98,89,202,0.45)",
                  }}
                  aria-hidden="true"
                >
                  {selectedPatient?.photo_url ? (
                    <img
                      src={selectedPatient.photo_url}
                      alt=""
                      style={{ width: 40, height: 40, objectFit: "cover" }}
                    />
                  ) : (
                    <i
                      className="bi bi-paw-fill text-white"
                      style={{ fontSize: "1rem" }}
                    />
                  )}
                </div>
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
                        <span className="ms-1">· {selectedClient.email}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary flex-shrink-0"
                onClick={handleClear}
              >
                Change
              </button>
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
                  <label htmlFor="patient_picker_input" className="form-label">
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
                      id="patient_picker_input"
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
                              String(c._id) === String(p.primary_client_id),
                          );
                          return (
                            <li
                              key={p._id}
                              className="list-group-item list-group-item-action py-2"
                              style={{
                                cursor: "pointer",
                                backgroundColor: "#ffffff",
                                color: "#2a2a45",
                              }}
                              onMouseDown={() => handleSelectPatient(p)}
                            >
                              <div className="d-flex align-items-center gap-2">
                                {/* Patient photo circle */}
                                <div
                                  className="rounded-circle flex-shrink-0 overflow-hidden d-flex align-items-center justify-content-center"
                                  style={{
                                    width: 36,
                                    height: 36,
                                    background: p.photo_url
                                      ? "transparent"
                                      : "rgba(98,89,202,0.45)",
                                  }}
                                  aria-hidden="true"
                                >
                                  {p.photo_url ? (
                                    <img
                                      src={p.photo_url}
                                      alt=""
                                      style={{
                                        width: 36,
                                        height: 36,
                                        objectFit: "cover",
                                      }}
                                    />
                                  ) : (
                                    <i
                                      className="bi bi-paw-fill text-white"
                                      style={{ fontSize: "0.85rem" }}
                                    />
                                  )}
                                </div>
                                <div>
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
                                </div>
                              </div>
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
                    <label htmlFor="client_picker_input" className="form-label">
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
                        id="client_picker_input"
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
                              style={{
                                cursor: "pointer",
                                backgroundColor: "#ffffff",
                                color: "#2a2a45",
                              }}
                              onMouseDown={() => handleSelectClient(c)}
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
                              onClick={() => handleSelectPatientFromClient(p)}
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
  );
};

export default PatientClientPicker;

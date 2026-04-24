import { useState, useMemo } from "react";
import { formatPhone } from "../../utils/formatters.js";

/**
 * ClientOnlyPicker — single-client search card.
 *
 * Renders a Bootstrap card (including the col/card wrapper) with a typeahead
 * search input and a selected-state display, matching the look and feel of
 * PatientClientPicker.
 *
 * Props:
 *   clients   {Array}    – full list of client objects
 *   clientId  {string}   – controlled selected client ID ("" for none)
 *   onChange  {Function} – (client_id: string) => void
 *   errors    {Object}   – { client_id?: string }
 *   label     {string}   – card header / input label (default "Client")
 *   required  {boolean}  – show required asterisk (default false)
 */
const ClientOnlyPicker = ({
  clients = [],
  clientId = "",
  onChange,
  errors = {},
  label = "Client",
  required = false,
}) => {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const activeClients = clients.filter((c) => c.is_active !== false);

  const selectedClient = clients.find((c) => c._id === clientId) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? activeClients.filter((c) =>
          `${c.first_name} ${c.last_name} ${c.email ?? ""} ${c.phone ?? ""}`
            .toLowerCase()
            .includes(q),
        )
      : activeClients;
    return base.slice(0, 10);
  }, [activeClients, query]);

  const handleSelect = (client) => {
    onChange(client._id);
    setQuery("");
    setOpen(false);
  };

  const handleClear = () => {
    onChange("");
    setQuery("");
    setOpen(false);
  };

  const isInvalid = !!errors.client_id;

  return (
    <div className="col-12">
      <div className={`card${isInvalid ? " border-danger" : ""}`}>
        <div className="card-header fw-semibold">
          {label}
          {required && (
            <span className="text-danger ms-1" aria-hidden="true">
              *
            </span>
          )}
        </div>
        <div className="card-body">
          {clientId && selectedClient ? (
            /* ── Selected display ──────────────────────────────── */
            <div className="d-flex align-items-start justify-content-between gap-3">
              <div>
                <div className="fw-semibold">
                  <i
                    className="bi bi-person-check me-2 text-primary"
                    aria-hidden="true"
                  />
                  {selectedClient.first_name} {selectedClient.last_name}
                </div>
                {selectedClient.email && (
                  <div className="text-muted small mt-1">
                    <i className="bi bi-envelope me-1" aria-hidden="true" />
                    {selectedClient.email}
                  </div>
                )}
                {selectedClient.phone && (
                  <div className="text-muted small">
                    <i className="bi bi-telephone me-1" aria-hidden="true" />
                    {formatPhone(selectedClient.phone)}
                  </div>
                )}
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
            <div style={{ position: "relative" }}>
              <label htmlFor="client_only_picker_input" className="form-label">
                Client name
                {required && (
                  <span className="text-danger ms-1" aria-hidden="true">
                    *
                  </span>
                )}
              </label>
              <div className={`input-group${isInvalid ? " is-invalid" : ""}`}>
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="client_only_picker_input"
                  type="text"
                  className={`form-control${isInvalid ? " is-invalid" : ""}`}
                  placeholder="Type to search clients…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setOpen(true);
                  }}
                  onFocus={() => setOpen(true)}
                  onBlur={() => setTimeout(() => setOpen(false), 150)}
                  autoComplete="off"
                  aria-autocomplete="list"
                  aria-expanded={open}
                />
                {isInvalid && (
                  <div className="invalid-feedback">{errors.client_id}</div>
                )}
              </div>

              {open &&
                (filtered.length > 0 ? (
                  <ul
                    className="list-group shadow"
                    role="listbox"
                    style={{
                      position: "absolute",
                      zIndex: 20,
                      width: "100%",
                      maxHeight: 220,
                      overflowY: "auto",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    {filtered.map((c) => (
                      <li
                        key={c._id}
                        role="option"
                        aria-selected="false"
                        className="list-group-item list-group-item-action py-2"
                        style={{
                          cursor: "pointer",
                          backgroundColor: "#ffffff",
                          color: "#2a2a45",
                        }}
                        onMouseDown={() => handleSelect(c)}
                      >
                        <span className="fw-semibold">
                          {c.first_name} {c.last_name}
                        </span>
                        {c.email && (
                          <span className="text-muted small ms-2">
                            {c.email}
                          </span>
                        )}
                        {c.phone && (
                          <span className="text-muted small ms-2">
                            · {formatPhone(c.phone)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : query.trim() ? (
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
                    No clients match &ldquo;{query}&rdquo;.
                  </div>
                ) : null)}

              {isInvalid && (
                <div className="text-danger small mt-1">{errors.client_id}</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClientOnlyPicker;

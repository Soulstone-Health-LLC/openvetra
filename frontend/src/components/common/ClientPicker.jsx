import { useState, useRef, useEffect } from "react";

/**
 * ClientPicker — searchable client selector for associating clients with a patient.
 *
 * Props:
 *   clients     {Array}     – full list of { _id, first_name, last_name }
 *   selected    {Array}     – array of selected client IDs
 *   onChange    {Function}  – called with new ID array when selection changes
 *   inputId     {string}    – id for the search input (for label association)
 *   isInvalid   {boolean}   – shows red border when true
 *   single      {boolean}   – when true, selecting a client replaces rather than appends
 *   placeholder {string}    – input placeholder text
 */
const ClientPicker = ({
  clients = [],
  selected = [],
  onChange,
  inputId,
  isInvalid,
  single = false,
  placeholder = "Search clients…",
}) => {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectedSet = new Set(selected);

  const filtered = clients.filter((c) => {
    if (selectedSet.has(c._id)) return false;
    const full = `${c.first_name} ${c.last_name}`.toLowerCase();
    return !query || full.includes(query.toLowerCase());
  });

  const addClient = (id) => {
    onChange(single ? [id] : [...selected, id]);
    setQuery("");
    setOpen(false);
  };

  const removeClient = (id) => {
    onChange(selected.filter((s) => s !== id));
  };

  const selectedClients = clients.filter((c) => selectedSet.has(c._id));

  // ── Single-select: show a "selected" card instead of the search input ──────
  const singleSelected =
    single && selectedClients.length > 0 ? selectedClients[0] : null;

  return (
    <div ref={containerRef} className="position-relative">
      {singleSelected ? (
        /* Single-select selected state */
        <div
          className={`d-flex align-items-center justify-content-between px-3 py-2 rounded border${isInvalid ? " border-danger" : ""}`}
          style={{
            backgroundColor: "#ffffff",
            color: "#2a2a45",
            minHeight: "38px",
          }}
        >
          <span className="fw-medium">
            <i
              className="bi bi-person-check me-2 text-primary"
              aria-hidden="true"
            />
            {singleSelected.first_name} {singleSelected.last_name}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-link p-0 ms-2 text-muted"
            style={{ fontSize: "0.8rem" }}
            aria-label={`Clear ${singleSelected.first_name} ${singleSelected.last_name}`}
            onClick={() => {
              onChange([]);
              // refocus the input on next tick so the dropdown can open
              setTimeout(() => {
                document.getElementById(inputId)?.focus();
              }, 0);
            }}
          >
            Change
          </button>
        </div>
      ) : (
        <>
          {/* Search input */}
          <div className={`input-group${isInvalid ? " is-invalid" : ""}`}>
            <span className="input-group-text">
              <i className="bi bi-search" aria-hidden="true" />
            </span>
            <input
              id={inputId}
              type="text"
              className={`form-control${isInvalid ? " is-invalid" : ""}`}
              placeholder={placeholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setOpen(true)}
              autoComplete="off"
              aria-autocomplete="list"
              aria-expanded={open}
            />
          </div>
        </>
      )}

      {/* Results dropdown */}
      {open && filtered.length > 0 && (
        <ul
          className="list-group position-absolute w-100 shadow"
          role="listbox"
          style={{
            zIndex: 1050,
            maxHeight: "12rem",
            overflowY: "auto",
            top: "calc(100% + 2px)",
            backgroundColor: "#ffffff",
          }}
        >
          {filtered.map((c) => (
            <li
              key={c._id}
              role="option"
              aria-selected="false"
              className="list-group-item list-group-item-action"
              style={{
                cursor: "pointer",
                color: "#2a2a45",
                backgroundColor: "#ffffff",
              }}
              onMouseDown={(e) => {
                e.preventDefault(); // prevent blur before click
                addClient(c._id);
              }}
            >
              {c.first_name} {c.last_name}
            </li>
          ))}
        </ul>
      )}

      {/* No results message */}
      {open && query && filtered.length === 0 && (
        <div
          className="position-absolute w-100 border rounded px-3 py-2 small"
          style={{
            zIndex: 1050,
            top: "calc(100% + 2px)",
            backgroundColor: "#ffffff",
            color: "#6c757d",
          }}
        >
          No clients found.
        </div>
      )}

      {/* Multi-select tags — rendered below the search input */}
      {!single && selectedClients.length > 0 && (
        <div
          className="d-flex flex-wrap gap-1 mt-2"
          aria-label="Selected clients"
        >
          {selectedClients.map((c) => (
            <span
              key={c._id}
              className="badge rounded-pill bg-primary d-inline-flex align-items-center gap-1 py-1 px-2"
            >
              {c.first_name} {c.last_name}
              <button
                type="button"
                className="btn-close btn-close-white"
                style={{ fontSize: "0.55rem" }}
                aria-label={`Remove ${c.first_name} ${c.last_name}`}
                onClick={() => removeClient(c._id)}
              />
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default ClientPicker;

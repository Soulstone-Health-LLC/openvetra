import { useState, useMemo } from "react";

/**
 * ProviderPicker
 *
 * Typeahead search for staff providers (veterinarians + vet techs).
 * Manages its own query/open state; syncs the display label when `value`
 * is set from outside (e.g. on edit-mode load).
 *
 * Props:
 *   value      — selected user _id (string), or "" for none
 *   onChange   — (userId: string) => void  — called with "" on clear
 *   users      — full users array from usersApi.getAll()
 *   persons    — full persons array from personsApi.getAll()
 *   id         — id attribute for the search input (default "provider_id")
 *   label      — label text, pass null/false to suppress (default "Provider")
 */
const ProviderPicker = ({
  value = "",
  onChange,
  users = [],
  persons = [],
  id = "provider_id",
  label = "Provider",
  required = false,
  error = null,
}) => {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  // Derive the selected provider's display name directly from value + persons
  const selectedLabel = useMemo(() => {
    if (!value || persons.length === 0) return "";
    const person = persons.find((p) => String(p.user_id) === String(value));
    return person ? (person.display_name ?? person.full_name ?? "") : "";
  }, [value, persons]);

  // Derive the list of provider users (veterinarians + vet techs only)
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

  // Map user_id → person record for display names / roles
  const personByUserId = useMemo(
    () => new Map(persons.map((p) => [String(p.user_id), p])),
    [persons],
  );

  // Derive the selected person record for avatar display
  const selectedPerson = useMemo(
    () => (value ? (personByUserId.get(String(value)) ?? null) : null),
    [value, personByUserId],
  );

  // Filter the provider list against the current query
  const filteredProviders = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? providerUsers.filter((u) => {
          const person = personByUserId.get(String(u._id));
          const name = person?.display_name ?? person?.full_name ?? u.email;
          return name.toLowerCase().includes(q);
        })
      : providerUsers;
    return base.slice(0, 10);
  }, [providerUsers, query, personByUserId]);

  return (
    <div>
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
          {required && (
            <span className="text-danger" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </label>
      )}

      {/* ── Selected state ─────────────────────────────────── */}
      {value ? (
        <div
          className="d-flex align-items-center justify-content-between px-3 py-2 rounded border"
          style={{
            backgroundColor: "#ffffff",
            color: "#2a2a45",
            minHeight: "38px",
          }}
        >
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 overflow-hidden"
              style={{
                width: 28,
                height: 28,
                background: selectedPerson?.avatar_url
                  ? "transparent"
                  : "rgba(98,89,202,0.45)",
              }}
              aria-hidden="true"
            >
              {selectedPerson?.avatar_url ? (
                <img
                  src={selectedPerson.avatar_url}
                  alt=""
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <i
                  className="bi bi-person-fill text-white"
                  style={{ fontSize: "0.8rem" }}
                />
              )}
            </div>
            <span className="fw-medium">{selectedLabel}</span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-link p-0 ms-2 text-muted"
            style={{ fontSize: "0.8rem" }}
            onClick={() => {
              onChange("");
              setQuery("");
              setTimeout(() => document.getElementById(id)?.focus(), 0);
            }}
          >
            Change
          </button>
        </div>
      ) : (
        /* ── Search state ───────────────────────────────────── */
        <div style={{ position: "relative" }}>
          <div className="input-group">
            <span className="input-group-text">
              <i className="bi bi-search" aria-hidden="true" />
            </span>
            <input
              id={id}
              type="text"
              className={`form-control${error ? " is-invalid" : ""}`}
              placeholder="Type to search providers…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
                onChange("");
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
              autoComplete="off"
            />
          </div>

          {open &&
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
                  const name =
                    person?.display_name ?? person?.full_name ?? u.email;
                  return (
                    <li
                      key={u._id}
                      className="list-group-item list-group-item-action py-2"
                      style={{
                        cursor: "pointer",
                        backgroundColor: "#ffffff",
                        color: "#2a2a45",
                      }}
                      onMouseDown={() => {
                        onChange(u._id);
                        setQuery(name);
                        setOpen(false);
                      }}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 overflow-hidden"
                          style={{
                            width: 28,
                            height: 28,
                            background: person?.avatar_url
                              ? "transparent"
                              : "rgba(98,89,202,0.45)",
                          }}
                          aria-hidden="true"
                        >
                          {person?.avatar_url ? (
                            <img
                              src={person.avatar_url}
                              alt=""
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                              }}
                            />
                          ) : (
                            <i
                              className="bi bi-person-fill text-white"
                              style={{ fontSize: "0.8rem" }}
                            />
                          )}
                        </div>
                        <div>
                          <span className="fw-semibold">{name}</span>
                        </div>
                      </div>
                    </li>
                  );
                })}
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
                No providers match &ldquo;{query}&rdquo;.
              </div>
            ) : null)}
        </div>
      )}
      {error && <div className="invalid-feedback d-block">{error}</div>}
    </div>
  );
};

export default ProviderPicker;

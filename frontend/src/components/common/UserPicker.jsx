import { useState, useMemo } from "react";

/**
 * UserPicker
 *
 * Typeahead search for all active users in the organization.
 * Derives display names from the persons array (same pattern as ProviderPicker)
 * and falls back to email when no person profile exists.
 *
 * Props:
 *   value    — selected user _id (string), or "" for none
 *   onChange — (userId: string) => void  — called with "" on clear
 *   users    — full users array from usersApi.getAll()
 *   persons  — full persons array from personsApi.getAll()
 *   id       — id attribute for the search input (default "user_picker")
 *   label    — label text, pass null/false to suppress (default "User")
 */
const UserPicker = ({
  value = "",
  onChange,
  users = [],
  persons = [],
  id = "user_picker",
  label = "User",
}) => {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  // Map user_id → person record for display names / roles
  const personByUserId = useMemo(
    () => new Map(persons.map((p) => [String(p.user_id), p])),
    [persons],
  );

  // Derive the selected user's display label
  const selectedLabel = useMemo(() => {
    if (!value) return "";
    const person = personByUserId.get(String(value));
    if (person) return person.display_name ?? person.full_name ?? "";
    const user = users.find((u) => String(u._id) === String(value));
    return user?.email ?? "";
  }, [value, personByUserId, users]);

  // Derive the selected person record for avatar display
  const selectedPerson = useMemo(
    () => (value ? (personByUserId.get(String(value)) ?? null) : null),
    [value, personByUserId],
  );

  // Active admin-portal users only (exclude pet_owner client accounts)
  const activeUsers = useMemo(
    () =>
      users.filter((u) => u.is_active !== false && u.app_role !== "pet_owner"),
    [users],
  );

  // Filter against the current query (search by name or email)
  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? activeUsers.filter((u) => {
          const person = personByUserId.get(String(u._id));
          const name = person?.display_name ?? person?.full_name ?? "";
          return (
            name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
          );
        })
      : activeUsers;
    return base.slice(0, 10);
  }, [activeUsers, query, personByUserId]);

  return (
    <div>
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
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
              className="form-control"
              placeholder="Type to search users…"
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
            (filteredUsers.length > 0 ? (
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
                {filteredUsers.map((u) => {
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
                No users match &ldquo;{query}&rdquo;.
              </div>
            ) : null)}
        </div>
      )}
    </div>
  );
};

export default UserPicker;

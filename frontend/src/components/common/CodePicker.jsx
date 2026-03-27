import { useState, useEffect, useRef } from "react";
import * as codesApi from "../../api/codes.js";

/**
 * CodePicker — combobox that searches the code catalog and falls back to free text.
 *
 * Renders a search input that queries GET /api/v1/codes as the user types (debounced).
 * Selecting a result fills the input with its description. If no catalog entry fits,
 * the user can simply type a value manually.
 *
 * Props:
 *   codeType    {string}   – code_type filter ('vaccine' | 'diagnosis' | 'service' | etc.)
 *   value       {string}   – controlled value (the text string)
 *   onChange    {Function} – (text, entry?) => void — entry is the full catalog object when
 *                            selected from the dropdown, undefined for manual input
 *   id          {string}   – id for the <input> (and htmlFor on the label)
 *   name        {string}   – name attribute for the <input>
 *   label       {string}   – label text (omit to render without a label)
 *   required    {boolean}
 *   placeholder {string}
 *   maxLength   {number}
 *   error       {string}   – validation error message
 */
const CodePicker = ({
  codeType,
  value = "",
  onChange,
  id,
  name,
  label,
  required = false,
  placeholder = "Search catalog or type manually…",
  maxLength,
  error,
}) => {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef(null);

  // Debounced API search triggered by value changes
  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (!value?.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await codesApi.getAll({
          code_type: codeType,
          q: value.trim(),
          is_active: true,
        });
        setResults(res.data ?? []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [value, codeType]);

  const handleChange = (e) => {
    onChange(e.target.value);
    setOpen(true);
  };

  const handleSelect = (entry) => {
    onChange(entry.description, entry);
    setResults([]);
    setOpen(false);
  };

  const handleFocus = () => {
    if (value?.trim()) setOpen(true);
  };

  const handleBlur = () => {
    setTimeout(() => setOpen(false), 150);
  };

  const showDropdown = open && value?.trim();

  return (
    <div>
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
          {required && (
            <span className="text-danger ms-1" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div style={{ position: "relative" }}>
        <div className="input-group">
          <span className="input-group-text">
            <i className="bi bi-search" aria-hidden="true" />
          </span>
          <input
            id={id}
            name={name}
            type="text"
            className={`form-control${error ? " is-invalid" : ""}`}
            value={value}
            onChange={handleChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
            placeholder={placeholder}
            maxLength={maxLength}
            autoComplete="off"
          />
          {error && <div className="invalid-feedback">{error}</div>}
        </div>

        {showDropdown &&
          (loading ? (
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
              <span
                className="spinner-border spinner-border-sm me-2"
                aria-hidden="true"
              />
              Searching catalog…
            </div>
          ) : results.length > 0 ? (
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
              {results.map((item) => (
                <li
                  key={item._id}
                  className="list-group-item list-group-item-action py-2"
                  style={{
                    cursor: "pointer",
                    backgroundColor: "#ffffff",
                    color: "#2a2a45",
                  }}
                  onMouseDown={() => handleSelect(item)}
                >
                  <span className="fw-semibold">{item.description}</span>
                  {item.code && (
                    <span className="badge bg-secondary ms-2 fw-normal">
                      {item.code}
                    </span>
                  )}
                  {item.system && (
                    <span className="text-muted small ms-2">{item.system}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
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
              No catalog entries match &ldquo;{value}&rdquo;. You can still
              enter the name manually.
            </div>
          ))}
      </div>
    </div>
  );
};

export default CodePicker;

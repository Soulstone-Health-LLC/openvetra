/**
 * DateInput — a controlled date input with an inline clear button.
 *
 * Renders a Bootstrap input-group containing a <input type="date"> and, when
 * a value is present, an appended × button that clears the value.
 *
 * Props:
 *   id          {string}   – id for the <input> (and htmlFor on the label)
 *   name        {string}   – name attribute
 *   label       {string}   – label text (omit to render without a label)
 *   required    {boolean}
 *   value       {string}   – controlled value (YYYY-MM-DD or "")
 *   onChange    {Function} – (value: string) => void
 *   error       {string}   – validation error message
 *   min         {string}   – min date (YYYY-MM-DD)
 *   max         {string}   – max date (YYYY-MM-DD)
 */
const DateInput = ({
  id,
  name,
  label,
  required = false,
  value = "",
  onChange,
  error,
  min,
  max,
}) => (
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
    <div className="input-group">
      <input
        id={id}
        name={name}
        type="date"
        className={`form-control${error ? " is-invalid" : ""}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        min={min}
        max={max}
      />
      {value && (
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={() => onChange("")}
          aria-label={`Clear ${label ?? "date"}`}
        >
          <i className="bi bi-x" aria-hidden="true" />
        </button>
      )}
      {error && <div className="invalid-feedback">{error}</div>}
    </div>
  </div>
);

export default DateInput;

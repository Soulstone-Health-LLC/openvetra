/**
 * PercentInput — a controlled percentage input.
 *
 * Renders a Bootstrap input-group with a "%" suffix. Uses type="text" with
 * inputMode="decimal" so the user can type naturally (no browser-native
 * number spinners). On blur, formats a valid number to exactly two decimal
 * places, stripping trailing zeros after the decimal when not needed
 * (e.g. "8.500" → "8.5", "8.00" → "8", "8.50" → "8.5").
 *
 * Props:
 *   id          {string}   – id for the <input> (and htmlFor on the label)
 *   name        {string}   – name attribute
 *   label       {string}   – label text (omit to render without a label)
 *   required    {boolean}
 *   value       {string}   – controlled value (raw numeric string or "")
 *   onChange    {Function} – (value: string) => void  called on every keystroke
 *   error       {string}   – validation error message
 *   disabled    {boolean}
 *   placeholder {string}   – defaults to "0"
 */
const PercentInput = ({
  id,
  name,
  label,
  required = false,
  value = "",
  onChange,
  error,
  disabled = false,
  placeholder = "0",
}) => {
  const handleBlur = () => {
    const n = parseFloat(value);
    if (!isNaN(n) && isFinite(n)) {
      // Remove unnecessary trailing zeros (8.50 → "8.5", 8.00 → "8")
      onChange(String(parseFloat(n.toFixed(4))));
    }
  };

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
      <div className="input-group">
        <input
          id={id}
          name={name}
          type="text"
          inputMode="decimal"
          className={`form-control${error ? " is-invalid" : ""}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={handleBlur}
          required={required}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
        />
        <span className="input-group-text">%</span>
        {error && <div className="invalid-feedback">{error}</div>}
      </div>
    </div>
  );
};

export default PercentInput;

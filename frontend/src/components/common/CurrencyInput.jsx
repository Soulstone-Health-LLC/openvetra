/**
 * CurrencyInput — a controlled USD currency input.
 *
 * Renders a Bootstrap input-group with a "$" prefix. Uses type="text" with
 * inputMode="decimal" so the user can type naturally (no browser-native
 * number spinners). Always displays two decimal places when not focused
 * (e.g. "30" → "30.00", "1.5" → "1.50"). On blur, formats the typed value
 * and calls onChange with the formatted string.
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
 *   placeholder {string}   – defaults to "0.00"
 */
import { useState } from "react";

const CurrencyInput = ({
  id,
  name,
  label,
  required = false,
  value = "",
  onChange,
  error,
  disabled = false,
  placeholder = "0.00",
}) => {
  const [focused, setFocused] = useState(false);

  const handleBlur = () => {
    setFocused(false);
    const n = parseFloat(value);
    if (!isNaN(n) && isFinite(n)) {
      onChange(n.toFixed(2));
    }
  };

  // When not focused, always render with two decimal places
  const displayValue =
    !focused && value !== ""
      ? (() => {
          const n = parseFloat(value);
          return !isNaN(n) && isFinite(n) ? n.toFixed(2) : value;
        })()
      : value;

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
        <span className="input-group-text">$</span>
        <input
          id={id}
          name={name}
          type="text"
          inputMode="decimal"
          className={`form-control${error ? " is-invalid" : ""}`}
          value={displayValue}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          required={required}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
        />
        {error && <div className="invalid-feedback">{error}</div>}
      </div>
    </div>
  );
};

export default CurrencyInput;

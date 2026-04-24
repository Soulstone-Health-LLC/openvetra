/**
 * PhoneInput — US phone number input with live (XXX) XXX-XXXX masking.
 *
 * Props:
 *   value        {string}   – raw digit string stored in form state (e.g. "5551234567")
 *   name         {string}   – input name attribute
 *   id           {string}   – input id attribute
 *   onChange     {Function} – called with a synthetic event { target: { name, value: rawDigits } }
 *                             compatible with the standard handleChange pattern used across all forms
 *   required     {boolean}
 *   isInvalid    {boolean}  – applies Bootstrap is-invalid class and shows errorMessage
 *   errorMessage {string}   – text shown in invalid-feedback when isInvalid is true
 *   autoComplete {string}   – defaults to "tel"
 */
const PhoneInput = ({
  value = "",
  name,
  id,
  onChange,
  required = false,
  isInvalid = false,
  errorMessage,
  autoComplete = "tel",
}) => {
  /** Convert raw digit string to (XXX) XXX-XXXX display format (partial-friendly). */
  const toDisplay = (digits) => {
    if (!digits) return "";
    if (digits.length <= 3) return `(${digits}`;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const handleChange = (e) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 10);
    onChange({ target: { name, value: raw } });
  };

  return (
    <>
      <input
        id={id}
        name={name}
        type="tel"
        className={`form-control${isInvalid ? " is-invalid" : ""}`}
        value={toDisplay(value)}
        onChange={handleChange}
        autoComplete={autoComplete}
        required={required}
        aria-required={required || undefined}
        placeholder="(555) 123-4567"
      />
      {isInvalid && errorMessage && (
        <div className="invalid-feedback">{errorMessage}</div>
      )}
    </>
  );
};

export default PhoneInput;

import { useState } from "react";

/**
 * Controlled-commit patient name search input.
 * Calls onSearch(value) when the user presses Enter or clicks the search button.
 * @param {string}   id        - HTML id for the input (for label association).
 * @param {function} onSearch  - Called with the current input value on commit.
 */
const PatientSearchInput = ({ id = "patient-search", onSearch }) => {
  const [value, setValue] = useState("");

  const commit = () => onSearch(value);

  return (
    <div>
      <label className="form-label" htmlFor={id}>
        Patient
      </label>
      <div className="input-group">
        <input
          id={id}
          type="search"
          className="form-control"
          placeholder="Search by patient name…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
          }}
        />
        <button
          className="btn btn-outline-secondary"
          type="button"
          onClick={commit}
          aria-label="Search"
        >
          <i className="bi bi-search" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default PatientSearchInput;

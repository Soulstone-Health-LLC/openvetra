import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import VaccinationModal from "../components/visits/VaccinationModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/vaccinations.js", () => ({
  create: vi.fn(),
  update: vi.fn(),
  getByPatient: vi.fn(),
}));
vi.mock("../api/locations.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/patients.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/clients.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/users.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/persons.js", () => ({ getAll: vi.fn() }));

vi.mock("../components/common/CodePicker.jsx", () => ({
  default: ({ value, onChange, id, name, label, required, error }) => (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        data-testid={`code-${id}`}
      />
      {error && <div className="invalid-feedback">{error}</div>}
    </div>
  ),
}));

vi.mock("../components/common/PatientClientPicker.jsx", () => ({
  default: ({ patientId, clientId, onChange, errors }) => (
    <div>
      <select
        data-testid="patient-picker"
        value={patientId}
        onChange={(e) =>
          onChange({ patient_id: e.target.value, client_id: clientId })
        }
      >
        <option value="">— Select patient —</option>
      </select>
      {errors?.patient_id && <div>{errors.patient_id}</div>}
    </div>
  ),
}));

vi.mock("../components/common/DateInput.jsx", () => ({
  default: ({ value, onChange, id, name, label, required, error }) => (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type="date"
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        data-testid={`date-${name || id}`}
      />
      {error && <div>{error}</div>}
    </div>
  ),
}));

vi.mock("../components/common/ProviderPicker.jsx", () => ({
  default: ({ value, onChange, id, label }) => (
    <div>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid="provider-picker"
      >
        <option value="">— None —</option>
      </select>
    </div>
  ),
}));

vi.mock("../components/common/CurrencyInput.jsx", () => ({
  default: ({ value, onChange, id, name, label, required, error }) => (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        data-testid={`currency-${id}`}
      />
      {error && <div>{error}</div>}
    </div>
  ),
}));

vi.mock("../components/common/PercentInput.jsx", () => ({
  default: ({ value, onChange, id, name, label }) => (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={`percent-${id}`}
      />
    </div>
  ),
}));

import * as vaccinationsApi from "../api/vaccinations.js";
import * as locationsApi from "../api/locations.js";
import * as patientsApi from "../api/patients.js";
import * as clientsApi from "../api/clients.js";
import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

const today = new Date().toISOString().slice(0, 10);

describe("VaccinationModal", () => {
  const baseProps = {
    show: true,
    onClose: vi.fn(),
    onSaved: vi.fn(),
    visitId: "visit1",
    patientId: "patient1",
    locationId: "loc1",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    locationsApi.getAll.mockResolvedValue({ data: [] });
    patientsApi.getAll.mockResolvedValue({ data: { data: [] } });
    clientsApi.getAll.mockResolvedValue({ data: { data: [] } });
    usersApi.getAll.mockResolvedValue({ data: [] });
    personsApi.getAll.mockResolvedValue({ data: [] });
    vaccinationsApi.getByPatient.mockResolvedValue({ data: [] });
  });

  it("renders 'Record Vaccination' title in create mode", () => {
    render(<VaccinationModal {...baseProps} />);
    expect(
      screen.getByText("Record Vaccination", { selector: ".modal-title" }),
    ).toBeInTheDocument();
  });

  it("renders 'Edit Vaccination' title in edit mode", () => {
    const item = {
      _id: "vax1",
      vaccine_name: "Rabies",
      administered_at: "2024-01-10T00:00:00.000Z",
    };
    render(<VaccinationModal {...baseProps} item={item} />);
    expect(screen.getByText("Edit Vaccination")).toBeInTheDocument();
  });

  it("shows 'Record Vaccination' submit button in create mode", () => {
    render(<VaccinationModal {...baseProps} />);
    expect(
      screen.getByText("Record Vaccination", {
        selector: "button[type=submit]",
      }),
    ).toBeInTheDocument();
  });

  it("shows 'Save Changes' submit button in edit mode", () => {
    const item = {
      _id: "vax1",
      vaccine_name: "Rabies",
      administered_at: "2024-01-10T00:00:00.000Z",
    };
    render(<VaccinationModal {...baseProps} item={item} />);
    expect(screen.getByText("Save Changes")).toBeInTheDocument();
  });

  it("shows validation error when vaccine_name is empty", async () => {
    render(<VaccinationModal {...baseProps} />);
    // Clear the administered_at default so only vaccine_name is missing
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(screen.getByText("Vaccine name is required.")).toBeInTheDocument(),
    );
  });

  it("calls vaccinationsApi.create on valid submit", async () => {
    vaccinationsApi.create.mockResolvedValueOnce({ data: { _id: "vax1" } });
    render(<VaccinationModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-vaccine_name"), {
      target: { value: "Rabies" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(vaccinationsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          vaccine_name: "Rabies",
          visit_id: "visit1",
          patient_id: "patient1",
        }),
      ),
    );
    await waitFor(() => expect(baseProps.onSaved).toHaveBeenCalled());
  });

  it("calls vaccinationsApi.update in edit mode", async () => {
    const item = {
      _id: "vax1",
      vaccine_name: "Rabies",
      administered_at: "2024-01-10T00:00:00.000Z",
    };
    vaccinationsApi.update.mockResolvedValueOnce({ data: item });
    render(<VaccinationModal {...baseProps} item={item} />);
    fireEvent.submit(screen.getByText("Save Changes").closest("form"));
    await waitFor(() =>
      expect(vaccinationsApi.update).toHaveBeenCalledWith(
        "vax1",
        expect.objectContaining({ vaccine_name: "Rabies" }),
      ),
    );
  });

  it("shows API error on failure", async () => {
    vaccinationsApi.create.mockRejectedValueOnce(new Error("fail"));
    render(<VaccinationModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-vaccine_name"), {
      target: { value: "Rabies" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Failed to save vaccination. Please try again."),
      ).toBeInTheDocument(),
    );
  });
});

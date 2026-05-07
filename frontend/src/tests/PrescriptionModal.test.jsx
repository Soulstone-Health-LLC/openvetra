import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PrescriptionModal from "../components/visits/PrescriptionModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/prescriptions.js", () => ({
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

import * as prescriptionsApi from "../api/prescriptions.js";
import * as locationsApi from "../api/locations.js";
import * as patientsApi from "../api/patients.js";
import * as clientsApi from "../api/clients.js";
import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

const today = new Date().toISOString().slice(0, 10);

describe("PrescriptionModal", () => {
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
    prescriptionsApi.getByPatient.mockResolvedValue({ data: [] });
  });

  it("renders 'Prescription' title in create mode", () => {
    render(<PrescriptionModal {...baseProps} />);
    expect(screen.getByText("Prescription")).toBeInTheDocument();
  });

  it("renders 'Edit Prescription' title in edit mode", () => {
    const item = {
      _id: "rx1",
      medication_name: "Amoxicillin",
      dosage: "250mg",
      frequency: "twice daily",
      quantity: "14",
      start_date: "2024-01-10T00:00:00.000Z",
      status: "active",
    };
    render(<PrescriptionModal {...baseProps} item={item} />);
    expect(screen.getByText("Edit Prescription")).toBeInTheDocument();
  });

  it("shows 'Add Prescription' submit button in create mode", () => {
    render(<PrescriptionModal {...baseProps} />);
    expect(
      screen.getByText("Add Prescription", { selector: "button[type=submit]" }),
    ).toBeInTheDocument();
  });

  it("shows validation error when medication_name is empty", async () => {
    render(<PrescriptionModal {...baseProps} />);
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Medication name is required."),
      ).toBeInTheDocument(),
    );
  });

  it("shows validation error when dosage is empty", async () => {
    render(<PrescriptionModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-medication_name"), {
      target: { value: "Amoxicillin" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(screen.getByText("Dosage is required.")).toBeInTheDocument(),
    );
  });

  it("calls prescriptionsApi.create on valid submit", async () => {
    prescriptionsApi.create.mockResolvedValueOnce({ data: { _id: "rx1" } });
    render(<PrescriptionModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-medication_name"), {
      target: { value: "Amoxicillin" },
    });
    fireEvent.change(screen.getByLabelText(/dosage/i), {
      target: { name: "dosage", value: "250mg" },
    });
    fireEvent.change(screen.getByLabelText(/frequency/i), {
      target: { name: "frequency", value: "twice daily" },
    });
    fireEvent.change(screen.getByLabelText(/quantity/i), {
      target: { name: "quantity", value: "14" },
    });
    // start_date is pre-filled with today
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(prescriptionsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          medication_name: "Amoxicillin",
          visit_id: "visit1",
          patient_id: "patient1",
        }),
      ),
    );
    await waitFor(() => expect(baseProps.onSaved).toHaveBeenCalled());
  });

  it("shows API error on failure", async () => {
    prescriptionsApi.create.mockRejectedValueOnce(new Error("fail"));
    render(<PrescriptionModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-medication_name"), {
      target: { value: "Amoxicillin" },
    });
    fireEvent.change(screen.getByLabelText(/dosage/i), {
      target: { name: "dosage", value: "250mg" },
    });
    fireEvent.change(screen.getByLabelText(/frequency/i), {
      target: { name: "frequency", value: "twice daily" },
    });
    fireEvent.change(screen.getByLabelText(/quantity/i), {
      target: { name: "quantity", value: "14" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Failed to save prescription. Please try again."),
      ).toBeInTheDocument(),
    );
  });
});

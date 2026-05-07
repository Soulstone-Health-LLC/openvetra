import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LabOrderModal from "../components/visits/LabOrderModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/labOrders.js", () => ({
  create: vi.fn(),
  update: vi.fn(),
  getByPatient: vi.fn(),
}));
vi.mock("../api/locations.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/patients.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/clients.js", () => ({ getAll: vi.fn() }));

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

import * as labOrdersApi from "../api/labOrders.js";
import * as locationsApi from "../api/locations.js";
import * as patientsApi from "../api/patients.js";
import * as clientsApi from "../api/clients.js";

describe("LabOrderModal", () => {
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
    labOrdersApi.getByPatient.mockResolvedValue({ data: [] });
  });

  it("renders 'Lab Order' title in create mode", () => {
    render(<LabOrderModal {...baseProps} />);
    expect(screen.getByText("Lab Order")).toBeInTheDocument();
  });

  it("renders 'Edit Lab Order' title in edit mode", () => {
    const item = {
      _id: "lr1",
      test_name: "CBC",
      status: "pending",
    };
    render(<LabOrderModal {...baseProps} item={item} />);
    expect(screen.getByText("Edit Lab Order")).toBeInTheDocument();
  });

  it("shows 'Add Lab Order' submit button in create mode", () => {
    render(<LabOrderModal {...baseProps} />);
    expect(screen.getByText("Add Lab Order")).toBeInTheDocument();
  });

  it("shows 'Save Changes' submit button in edit mode", () => {
    const item = { _id: "lr1", test_name: "CBC", status: "pending" };
    render(<LabOrderModal {...baseProps} item={item} />);
    expect(screen.getByText("Save Changes")).toBeInTheDocument();
  });

  it("shows validation error when test_name is empty", async () => {
    render(<LabOrderModal {...baseProps} />);
    fireEvent.submit(screen.getByText("Add Lab Order").closest("form"));
    await waitFor(() =>
      expect(screen.getByText("Test name is required.")).toBeInTheDocument(),
    );
  });

  it("calls labOrdersApi.create on valid submit", async () => {
    labOrdersApi.create.mockResolvedValueOnce({ data: { _id: "lr1" } });
    render(<LabOrderModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-lr-test_name"), {
      target: { value: "CBC" },
    });
    fireEvent.submit(screen.getByText("Add Lab Order").closest("form"));
    await waitFor(() =>
      expect(labOrdersApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          test_name: "CBC",
          visit_id: "visit1",
          patient_id: "patient1",
        }),
      ),
    );
    await waitFor(() => expect(baseProps.onSaved).toHaveBeenCalled());
  });

  it("calls labOrdersApi.update in edit mode", async () => {
    const item = { _id: "lr1", test_name: "CBC", status: "pending" };
    labOrdersApi.update.mockResolvedValueOnce({ data: item });
    render(<LabOrderModal {...baseProps} item={item} />);
    fireEvent.submit(screen.getByText("Save Changes").closest("form"));
    await waitFor(() =>
      expect(labOrdersApi.update).toHaveBeenCalledWith(
        "lr1",
        expect.objectContaining({ test_name: "CBC" }),
      ),
    );
  });

  it("shows API error on failure", async () => {
    labOrdersApi.create.mockRejectedValueOnce(new Error("fail"));
    render(<LabOrderModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-lr-test_name"), {
      target: { value: "CBC" },
    });
    fireEvent.submit(screen.getByText("Add Lab Order").closest("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Failed to save lab order. Please try again."),
      ).toBeInTheDocument(),
    );
  });
});

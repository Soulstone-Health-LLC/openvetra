import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DiagnosisModal from "../components/visits/DiagnosisModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/diagnoses.js", () => ({
  create: vi.fn(),
  update: vi.fn(),
  getByPatient: vi.fn(),
}));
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
        data-testid={`code-${name || id}`}
      />
      {error && <div className="invalid-feedback">{error}</div>}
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
        data-testid={`date-${name}`}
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

import * as diagnosesApi from "../api/diagnoses.js";
import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

describe("DiagnosisModal", () => {
  const baseProps = {
    show: true,
    onClose: vi.fn(),
    onSaved: vi.fn(),
    visitId: "visit1",
    patientId: "patient1",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    usersApi.getAll.mockResolvedValue({ data: [] });
    personsApi.getAll.mockResolvedValue({ data: [] });
    diagnosesApi.getByPatient.mockResolvedValue({ data: [] });
  });

  it("renders 'Diagnosis' title in create mode", () => {
    render(<DiagnosisModal {...baseProps} />);
    expect(screen.getByText("Diagnosis")).toBeInTheDocument();
  });

  it("renders 'Edit Diagnosis' title in edit mode", () => {
    const item = {
      _id: "dx1",
      description: "Diabetes",
      status: "confirmed",
      diagnosed_at: "2024-01-10T00:00:00.000Z",
    };
    render(<DiagnosisModal {...baseProps} item={item} />);
    expect(screen.getByText("Edit Diagnosis")).toBeInTheDocument();
  });

  it("shows 'Add Diagnosis' submit button in create mode", () => {
    render(<DiagnosisModal {...baseProps} />);
    expect(screen.getByText("Add Diagnosis")).toBeInTheDocument();
  });

  it("shows 'Save Changes' submit button in edit mode", () => {
    const item = {
      _id: "dx1",
      description: "Diabetes",
      status: "confirmed",
      diagnosed_at: "2024-01-10T00:00:00.000Z",
    };
    render(<DiagnosisModal {...baseProps} item={item} />);
    expect(screen.getByText("Save Changes")).toBeInTheDocument();
  });

  it("shows validation error when description is empty", async () => {
    render(<DiagnosisModal {...baseProps} />);
    fireEvent.submit(screen.getByText("Add Diagnosis").closest("form"));
    await waitFor(() =>
      expect(screen.getByText("Description is required.")).toBeInTheDocument(),
    );
  });

  it("calls diagnosesApi.create on valid submit", async () => {
    diagnosesApi.create.mockResolvedValueOnce({ data: { _id: "dx1" } });
    render(<DiagnosisModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-description"), {
      target: { value: "Parvovirus" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(diagnosesApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          description: "Parvovirus",
          visit_id: "visit1",
          patient_id: "patient1",
        }),
      ),
    );
    await waitFor(() => expect(baseProps.onSaved).toHaveBeenCalled());
  });

  it("calls diagnosesApi.update in edit mode", async () => {
    const item = {
      _id: "dx1",
      description: "Diabetes",
      status: "confirmed",
      diagnosed_at: "2024-01-10T00:00:00.000Z",
    };
    diagnosesApi.update.mockResolvedValueOnce({ data: item });
    render(<DiagnosisModal {...baseProps} item={item} />);
    fireEvent.submit(screen.getByText("Save Changes").closest("form"));
    await waitFor(() =>
      expect(diagnosesApi.update).toHaveBeenCalledWith(
        "dx1",
        expect.objectContaining({ description: "Diabetes" }),
      ),
    );
  });

  it("shows API error on failure", async () => {
    diagnosesApi.create.mockRejectedValueOnce(new Error("fail"));
    render(<DiagnosisModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-description"), {
      target: { value: "Diabetes" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Failed to save diagnosis. Please try again."),
      ).toBeInTheDocument(),
    );
  });
});

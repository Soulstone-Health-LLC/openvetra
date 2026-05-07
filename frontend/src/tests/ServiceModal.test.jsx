import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ServiceModal from "../components/visits/ServiceModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/services.js", () => ({
  create: vi.fn(),
  update: vi.fn(),
  getByPatient: vi.fn(),
}));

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
      {error && <div className="invalid-feedback">{error}</div>}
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

import * as servicesApi from "../api/services.js";

describe("ServiceModal", () => {
  const baseProps = {
    show: true,
    onClose: vi.fn(),
    onSaved: vi.fn(),
    visitId: "visit1",
    patientId: "patient1",
    clientId: "client1",
    locationId: "loc1",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    servicesApi.getByPatient.mockResolvedValue({ data: [] });
  });

  it("renders 'Add Service' title in create mode", () => {
    render(<ServiceModal {...baseProps} />);
    expect(
      screen.getByText("Add Service", { selector: ".modal-title" }),
    ).toBeInTheDocument();
  });

  it("renders 'Edit Service' title in edit mode", () => {
    const item = {
      _id: "svc1",
      service_name: "Exam",
      quantity: 1,
      unit_price: 75,
      is_taxable: false,
      tax_rate: 0,
    };
    render(<ServiceModal {...baseProps} item={item} />);
    expect(screen.getByText("Edit Service")).toBeInTheDocument();
  });

  it("shows 'Add Service' submit button in create mode", () => {
    render(<ServiceModal {...baseProps} />);
    expect(
      screen.getByText("Add Service", { selector: "button[type=submit]" }),
    ).toBeInTheDocument();
  });

  it("shows 'Save Changes' submit button in edit mode", () => {
    const item = {
      _id: "svc1",
      service_name: "Exam",
      quantity: 1,
      unit_price: 75,
      is_taxable: false,
      tax_rate: 0,
    };
    render(<ServiceModal {...baseProps} item={item} />);
    expect(screen.getByText("Save Changes")).toBeInTheDocument();
  });

  it("shows validation error when service_name is empty", async () => {
    render(<ServiceModal {...baseProps} />);
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(screen.getByText("Service name is required.")).toBeInTheDocument(),
    );
  });

  it("shows validation error when unit_price is missing", async () => {
    render(<ServiceModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-svc-service_name"), {
      target: { value: "Exam" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(screen.getByText("Unit price is required.")).toBeInTheDocument(),
    );
  });

  it("calls servicesApi.create on valid submit", async () => {
    servicesApi.create.mockResolvedValueOnce({ data: { _id: "svc1" } });
    render(<ServiceModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-svc-service_name"), {
      target: { value: "Exam" },
    });
    fireEvent.change(screen.getByTestId("currency-svc-unit_price"), {
      target: { value: "75" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(servicesApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          service_name: "Exam",
          visit_id: "visit1",
          patient_id: "patient1",
        }),
      ),
    );
    await waitFor(() => expect(baseProps.onSaved).toHaveBeenCalled());
  });

  it("calls servicesApi.update in edit mode", async () => {
    const item = {
      _id: "svc1",
      service_name: "Exam",
      quantity: 1,
      unit_price: 75,
      is_taxable: false,
      tax_rate: 0,
    };
    servicesApi.update.mockResolvedValueOnce({ data: item });
    render(<ServiceModal {...baseProps} item={item} />);
    fireEvent.submit(screen.getByText("Save Changes").closest("form"));
    await waitFor(() =>
      expect(servicesApi.update).toHaveBeenCalledWith(
        "svc1",
        expect.objectContaining({ service_name: "Exam" }),
      ),
    );
  });

  it("shows API error on failure", async () => {
    servicesApi.create.mockRejectedValueOnce(new Error("fail"));
    render(<ServiceModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("code-svc-service_name"), {
      target: { value: "Exam" },
    });
    fireEvent.change(screen.getByTestId("currency-svc-unit_price"), {
      target: { value: "75" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Failed to save service. Please try again."),
      ).toBeInTheDocument(),
    );
  });
});

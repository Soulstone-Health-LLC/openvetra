import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import RecordPaymentModal from "../components/payments/RecordPaymentModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/payments.js", () => ({ create: vi.fn() }));
vi.mock("../api/clients.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/locations.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/users.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/persons.js", () => ({ getAll: vi.fn() }));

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
        data-testid={`currency-${name}`}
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

vi.mock("../components/common/ClientOnlyPicker.jsx", () => ({
  default: ({ clients, clientId, onChange, errors }) => (
    <div>
      <label htmlFor="client-picker">Client</label>
      <select
        id="client-picker"
        value={clientId}
        onChange={(e) => onChange(e.target.value)}
        data-testid="client-picker"
      >
        <option value="">— Select client —</option>
        {clients.map((c) => (
          <option key={c._id} value={c._id}>
            {c.first_name} {c.last_name}
          </option>
        ))}
      </select>
      {errors?.client_id && <div>{errors.client_id}</div>}
    </div>
  ),
}));

vi.mock("../components/common/UserPicker.jsx", () => ({
  default: ({ value, onChange, id, label }) => (
    <div>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid="user-picker"
      >
        <option value="">— None —</option>
      </select>
    </div>
  ),
}));

import * as paymentsApi from "../api/payments.js";
import * as locationsApi from "../api/locations.js";
import * as usersApi from "../api/users.js";
import * as clientsApi from "../api/clients.js";
import * as personsApi from "../api/persons.js";

const mockLocation = { _id: "loc1", name: "Main Clinic" };
const mockClient = { _id: "cli1", first_name: "Alice", last_name: "Smith" };

describe("RecordPaymentModal", () => {
  const baseProps = {
    show: true,
    onClose: vi.fn(),
    onSaved: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    locationsApi.getAll.mockResolvedValue({ data: [mockLocation] });
    usersApi.getAll.mockResolvedValue({ data: [] });
    clientsApi.getAll.mockResolvedValue({ data: { data: [mockClient] } });
    personsApi.getAll.mockResolvedValue({ data: [] });
  });

  it("renders 'Record Payment' title", () => {
    render(<RecordPaymentModal {...baseProps} />);
    expect(
      screen.getByText("Record Payment", { selector: ".modal-title" }),
    ).toBeInTheDocument();
  });

  it("shows Record Payment submit button", () => {
    render(<RecordPaymentModal {...baseProps} />);
    expect(
      screen.getByText("Record Payment", { selector: "button[type=submit]" }),
    ).toBeInTheDocument();
  });

  it("shows validation error when client not selected", async () => {
    render(<RecordPaymentModal {...baseProps} />);
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(screen.getByText("Client is required.")).toBeInTheDocument(),
    );
  });

  it("shows validation error when location not selected", async () => {
    render(<RecordPaymentModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.getByTestId("client-picker")).toBeInTheDocument(),
    );
    fireEvent.change(screen.getByTestId("client-picker"), {
      target: { value: "cli1" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(screen.getByText("Location is required.")).toBeInTheDocument(),
    );
  });

  it("shows validation error when amount is missing", async () => {
    render(<RecordPaymentModal {...baseProps} />);
    await waitFor(() => screen.getByTestId("client-picker"));
    fireEvent.change(screen.getByTestId("client-picker"), {
      target: { value: "cli1" },
    });
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { name: "location_id", value: "loc1" },
    });
    fireEvent.change(screen.getByLabelText(/payment method/i), {
      target: { name: "payment_method", value: "cash" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Amount must be greater than zero."),
      ).toBeInTheDocument(),
    );
  });

  it("calls paymentsApi.create and onSaved on successful submit", async () => {
    paymentsApi.create.mockResolvedValueOnce({ data: { _id: "pay1" } });
    render(<RecordPaymentModal {...baseProps} />);
    await waitFor(() => screen.getByTestId("client-picker"));
    fireEvent.change(screen.getByTestId("client-picker"), {
      target: { value: "cli1" },
    });
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { name: "location_id", value: "loc1" },
    });
    fireEvent.change(screen.getByTestId("currency-amount"), {
      target: { value: "100" },
    });
    fireEvent.change(screen.getByLabelText(/payment method/i), {
      target: { name: "payment_method", value: "cash" },
    });
    fireEvent.change(screen.getByTestId("date-payment_date"), {
      target: { value: "2024-01-15" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(paymentsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ client_id: "cli1", amount: 100 }),
      ),
    );
    await waitFor(() => expect(baseProps.onSaved).toHaveBeenCalled());
  });

  it("shows API error on failure", async () => {
    paymentsApi.create.mockRejectedValueOnce(new Error("fail"));
    render(<RecordPaymentModal {...baseProps} />);
    await waitFor(() => screen.getByTestId("client-picker"));
    fireEvent.change(screen.getByTestId("client-picker"), {
      target: { value: "cli1" },
    });
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { name: "location_id", value: "loc1" },
    });
    fireEvent.change(screen.getByTestId("currency-amount"), {
      target: { value: "100" },
    });
    fireEvent.change(screen.getByLabelText(/payment method/i), {
      target: { name: "payment_method", value: "cash" },
    });
    fireEvent.change(screen.getByTestId("date-payment_date"), {
      target: { value: "2024-01-15" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Failed to record payment. Please try again."),
      ).toBeInTheDocument(),
    );
  });
});

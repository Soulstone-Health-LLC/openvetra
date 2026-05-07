import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import EditPaymentModal from "../components/payments/EditPaymentModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/payments.js", () => ({ update: vi.fn() }));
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
import * as personsApi from "../api/persons.js";

const mockPayment = {
  _id: "pay1",
  location_id: "loc1",
  amount: 100,
  payment_method: "cash",
  payment_date: "2024-01-15T00:00:00.000Z",
  check_number: "",
  card_last_four: "",
  received_by: "",
  notes: "",
  client: { first_name: "Alice", last_name: "Smith" },
};

const mockLocation = { _id: "loc1", name: "Main Clinic" };

describe("EditPaymentModal", () => {
  const baseProps = {
    show: true,
    payment: mockPayment,
    onClose: vi.fn(),
    onSaved: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    locationsApi.getAll.mockResolvedValue({ data: [mockLocation] });
    usersApi.getAll.mockResolvedValue({ data: [] });
    personsApi.getAll.mockResolvedValue({ data: [] });
  });

  it("renders 'Edit Payment' title", () => {
    render(<EditPaymentModal {...baseProps} />);
    expect(screen.getByText("Edit Payment")).toBeInTheDocument();
  });

  it("pre-fills amount from payment prop", () => {
    render(<EditPaymentModal {...baseProps} />);
    expect(screen.getByTestId("currency-amount")).toHaveValue("100");
  });

  it("pre-fills payment method from payment prop", async () => {
    render(<EditPaymentModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.getByLabelText(/payment method/i)).toHaveValue("cash"),
    );
  });

  it("shows client name (read-only)", () => {
    render(<EditPaymentModal {...baseProps} />);
    expect(screen.getByText("Alice Smith")).toBeInTheDocument();
  });

  it("shows validation error when location is cleared", async () => {
    render(<EditPaymentModal {...baseProps} />);
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { name: "location_id", value: "" },
    });
    fireEvent.submit(screen.getByText("Save Changes").closest("form"));
    await waitFor(() =>
      expect(screen.getByText("Location is required.")).toBeInTheDocument(),
    );
  });

  it("shows validation error when amount is zero", async () => {
    render(<EditPaymentModal {...baseProps} />);
    fireEvent.change(screen.getByTestId("currency-amount"), {
      target: { value: "0" },
    });
    fireEvent.submit(screen.getByText("Save Changes").closest("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Amount must be greater than zero."),
      ).toBeInTheDocument(),
    );
  });

  it("calls paymentsApi.update and onSaved on successful submit", async () => {
    paymentsApi.update.mockResolvedValueOnce({ data: mockPayment });
    render(<EditPaymentModal {...baseProps} />);
    fireEvent.submit(screen.getByText("Save Changes").closest("form"));
    await waitFor(() =>
      expect(paymentsApi.update).toHaveBeenCalledWith(
        "pay1",
        expect.objectContaining({ amount: 100, payment_method: "cash" }),
      ),
    );
    await waitFor(() => expect(baseProps.onSaved).toHaveBeenCalled());
  });

  it("shows API error on failure", async () => {
    paymentsApi.update.mockRejectedValueOnce({
      response: { data: { message: "Update failed" } },
    });
    render(<EditPaymentModal {...baseProps} />);
    fireEvent.submit(screen.getByText("Save Changes").closest("form"));
    await waitFor(() =>
      expect(screen.getByText("Update failed")).toBeInTheDocument(),
    );
  });
});

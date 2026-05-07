import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AllocateModal from "../components/common/AllocateModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/payments.js", () => ({
  getUnallocated: vi.fn(),
}));

vi.mock("../api/allocations.js", () => ({
  create: vi.fn(),
}));

vi.mock("../components/common/LoadingSpinner.jsx", () => ({
  default: ({ message }) => <div data-testid="loading-spinner">{message}</div>,
}));

vi.mock("../components/common/CurrencyInput.jsx", () => ({
  default: ({ value, onChange, id, name, label, required }) => (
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
    </div>
  ),
}));

import * as paymentsApi from "../api/payments.js";
import * as allocationsApi from "../api/allocations.js";

const baseCharge = {
  _id: "charge1",
  client_id: "client1",
  remaining_balance: 75.0,
  description: "Office Visit",
  source_type: "service_item",
  quantity: 1,
  unit_price: 75.0,
  total_amount: 75.0,
};

const basePayment = {
  _id: "pay1",
  payment_date: "2024-01-15T00:00:00.000Z",
  payment_method: "cash",
  amount: 100,
  remaining: 100,
};

describe("AllocateModal", () => {
  const baseProps = {
    show: true,
    charge: baseCharge,
    onClose: vi.fn(),
    onSuccess: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    paymentsApi.getUnallocated.mockResolvedValue({
      data: { data: [basePayment] },
    });
  });

  it("renders 'Allocate Payment' title", async () => {
    render(<AllocateModal {...baseProps} />);
    expect(screen.getByText("Allocate Payment")).toBeInTheDocument();
  });

  it("renders charge description in modal body", async () => {
    render(<AllocateModal {...baseProps} />);
    expect(screen.getByText("Office Visit")).toBeInTheDocument();
  });

  it("calls paymentsApi.getUnallocated on show", async () => {
    render(<AllocateModal {...baseProps} />);
    await waitFor(() =>
      expect(paymentsApi.getUnallocated).toHaveBeenCalledWith({
        client_id: "client1",
        filter: "unallocated",
        limit: 100,
      }),
    );
  });

  it("shows error when no payment is selected on submit", async () => {
    render(<AllocateModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.queryByTestId("loading-spinner")).not.toBeInTheDocument(),
    );
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(screen.getByText("Please select a payment.")).toBeInTheDocument(),
    );
  });

  it("shows error when amount is zero", async () => {
    render(<AllocateModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.queryByTestId("loading-spinner")).not.toBeInTheDocument(),
    );
    // select payment
    const select = document.getElementById("alloc-payment");
    fireEvent.change(select, { target: { value: "pay1", name: "payment_id" } });
    // clear amount
    const amountInput = screen.getByTestId("currency-amount");
    fireEvent.change(amountInput, { target: { value: "0" } });
    fireEvent.submit(amountInput.closest("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Amount must be a positive number."),
      ).toBeInTheDocument(),
    );
  });

  it("shows error on load failure", async () => {
    paymentsApi.getUnallocated.mockRejectedValueOnce(new Error("fail"));
    render(<AllocateModal {...baseProps} />);
    await waitFor(() =>
      expect(
        screen.getByText("Failed to load payments for this client."),
      ).toBeInTheDocument(),
    );
  });

  it("calls allocationsApi.create and onSuccess on successful submit", async () => {
    allocationsApi.create.mockResolvedValueOnce({ data: {} });
    render(<AllocateModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.queryByTestId("loading-spinner")).not.toBeInTheDocument(),
    );
    const select = document.getElementById("alloc-payment");
    fireEvent.change(select, { target: { value: "pay1", name: "payment_id" } });
    const amountInput = screen.getByTestId("currency-amount");
    fireEvent.change(amountInput, { target: { value: "75" } });
    fireEvent.submit(amountInput.closest("form"));
    await waitFor(() =>
      expect(allocationsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          payment_id: "pay1",
          charge_id: "charge1",
          amount: 75,
        }),
      ),
    );
    await waitFor(() => expect(baseProps.onSuccess).toHaveBeenCalled());
  });

  it("shows 'No payments' alert when no payments available", async () => {
    paymentsApi.getUnallocated.mockResolvedValueOnce({ data: { data: [] } });
    render(<AllocateModal {...baseProps} />);
    await waitFor(() =>
      expect(
        screen.getByText(
          /No payments with available balance found for this client/i,
        ),
      ).toBeInTheDocument(),
    );
  });
});

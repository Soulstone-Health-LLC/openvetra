import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import CorrectChargeModal from "../components/common/CorrectChargeModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/charges.js", () => ({
  correctCharge: vi.fn(),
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

vi.mock("../components/common/PercentInput.jsx", () => ({
  default: ({ value, onChange, id, name, label }) => (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={`percent-${name}`}
      />
    </div>
  ),
}));

import * as chargesApi from "../api/charges.js";

const baseCharge = {
  _id: "charge1",
  quantity: 2,
  unit_price: 50,
  is_taxable: false,
  tax_rate: 0,
  description: "Exam",
  source_type: "service_item",
  posted_at: "2024-01-15T00:00:00.000Z",
  total_amount: 100,
};

describe("CorrectChargeModal", () => {
  const baseProps = {
    show: true,
    charge: baseCharge,
    onClose: vi.fn(),
    onSaved: vi.fn(),
  };

  beforeEach(() => vi.clearAllMocks());

  it("renders 'Correct Charge' title", () => {
    render(<CorrectChargeModal {...baseProps} />);
    expect(screen.getByText("Correct Charge")).toBeInTheDocument();
  });

  it("pre-fills quantity from charge", () => {
    render(<CorrectChargeModal {...baseProps} />);
    expect(screen.getByDisplayValue("2")).toBeInTheDocument();
  });

  it("pre-fills unit_price from charge", () => {
    render(<CorrectChargeModal {...baseProps} />);
    expect(screen.getByTestId("currency-unit_price")).toHaveValue("50");
  });

  it("shows validation error when unit_price is zero", async () => {
    render(<CorrectChargeModal {...baseProps} />);
    const priceInput = screen.getByTestId("currency-unit_price");
    fireEvent.change(priceInput, { target: { value: "0" } });
    fireEvent.submit(priceInput.closest("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Unit price must be a positive number."),
      ).toBeInTheDocument(),
    );
  });

  it("calls chargesApi.correctCharge on valid submit", async () => {
    chargesApi.correctCharge.mockResolvedValueOnce({
      data: { _id: "charge1" },
    });
    render(<CorrectChargeModal {...baseProps} />);
    fireEvent.submit(screen.getByTestId("currency-unit_price").closest("form"));
    await waitFor(() =>
      expect(chargesApi.correctCharge).toHaveBeenCalledWith(
        "charge1",
        expect.objectContaining({ unit_price: 50, quantity: 2 }),
      ),
    );
  });

  it("calls onSaved with updated charge on success", async () => {
    const updated = { _id: "charge1", unit_price: 50, quantity: 2 };
    chargesApi.correctCharge.mockResolvedValueOnce({ data: updated });
    render(<CorrectChargeModal {...baseProps} />);
    fireEvent.submit(screen.getByTestId("currency-unit_price").closest("form"));
    await waitFor(() =>
      expect(baseProps.onSaved).toHaveBeenCalledWith(updated),
    );
  });

  it("shows error on API failure", async () => {
    chargesApi.correctCharge.mockRejectedValueOnce({
      response: { data: { message: "Server error" } },
    });
    render(<CorrectChargeModal {...baseProps} />);
    fireEvent.submit(screen.getByTestId("currency-unit_price").closest("form"));
    await waitFor(() =>
      expect(screen.getByText("Server error")).toBeInTheDocument(),
    );
  });

  it("has Cancel and Save Correction buttons", () => {
    render(<CorrectChargeModal {...baseProps} />);
    expect(screen.getByText("Cancel")).toBeInTheDocument();
    expect(screen.getByText("Save Correction")).toBeInTheDocument();
  });
});

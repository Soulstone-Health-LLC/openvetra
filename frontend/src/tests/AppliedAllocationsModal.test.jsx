import { render, screen, waitFor } from "@testing-library/react";
import AppliedAllocationsModal from "../components/payments/AppliedAllocationsModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/allocations.js", () => ({ getByPayment: vi.fn() }));

vi.mock("../components/common/LoadingSpinner.jsx", () => ({
  default: ({ message }) => <div data-testid="loading-spinner">{message}</div>,
}));

import * as allocationsApi from "../api/allocations.js";

const mockPayment = {
  _id: "pay1",
  payment_date: "2024-01-15T00:00:00.000Z",
  payment_method: "cash",
  amount: 100,
  client: { first_name: "Alice", last_name: "Smith" },
};

const mockAllocation = {
  _id: "alloc1",
  amount: 75,
  charge_id: {
    _id: "charge1",
    description: "Office Visit",
    source_type: "service_item",
    total_amount: 75,
    posted_at: "2024-01-10T00:00:00.000Z",
    patient_id: { name: "Buddy" },
  },
};

describe("AppliedAllocationsModal", () => {
  const baseProps = {
    show: true,
    payment: mockPayment,
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    allocationsApi.getByPayment.mockResolvedValue({ data: [mockAllocation] });
  });

  it("renders 'Applied Allocations' title", () => {
    render(<AppliedAllocationsModal {...baseProps} />);
    expect(screen.getByText("Applied Allocations")).toBeInTheDocument();
  });

  it("shows client name from payment", () => {
    render(<AppliedAllocationsModal {...baseProps} />);
    expect(screen.getByText("Alice Smith")).toBeInTheDocument();
  });

  it("calls allocationsApi.getByPayment with payment _id", async () => {
    render(<AppliedAllocationsModal {...baseProps} />);
    await waitFor(() =>
      expect(allocationsApi.getByPayment).toHaveBeenCalledWith("pay1"),
    );
  });

  it("renders allocation rows after loading", async () => {
    render(<AppliedAllocationsModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.getByText("Office Visit")).toBeInTheDocument(),
    );
    expect(screen.getByText("Service")).toBeInTheDocument();
    expect(screen.getByText("Buddy")).toBeInTheDocument();
  });

  it("shows 'No allocations' when list is empty", async () => {
    allocationsApi.getByPayment.mockResolvedValueOnce({ data: [] });
    render(<AppliedAllocationsModal {...baseProps} />);
    await waitFor(() =>
      expect(
        screen.getByText(/No allocations recorded for this payment yet/i),
      ).toBeInTheDocument(),
    );
  });

  it("shows error on load failure", async () => {
    allocationsApi.getByPayment.mockRejectedValueOnce(new Error("fail"));
    render(<AppliedAllocationsModal {...baseProps} />);
    await waitFor(() =>
      expect(
        screen.getByText("Failed to load allocations for this payment."),
      ).toBeInTheDocument(),
    );
  });

  it("shows Close button", () => {
    render(<AppliedAllocationsModal {...baseProps} />);
    expect(screen.getByText("Close")).toBeInTheDocument();
  });
});

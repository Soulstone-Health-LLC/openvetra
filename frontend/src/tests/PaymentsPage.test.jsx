import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PaymentsPage from "../pages/admin/ledger/PaymentsPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/payments.js", () => ({
  getUnallocated: vi.fn(),
  getAll: vi.fn(),
  remove: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  autoAllocate: vi.fn(),
}));

vi.mock("../api/allocations.js", () => ({
  getAll: vi.fn(),
  create: vi.fn(),
  getSummary: vi.fn(),
}));

vi.mock("../components/common/LoadingSpinner.jsx", () => ({
  default: () => <div>Loading...</div>,
}));

vi.mock("../components/common/ErrorAlert.jsx", () => ({
  default: ({ error }) => (error ? <div role="alert">{String(error)}</div> : null),
}));

vi.mock("../components/common/DateInput.jsx", () => ({
  default: ({ id, label, value, onChange }) => (
    <div>
      {label && <label htmlFor={id}>{label}</label>}
      <input id={id} type="date" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  ),
}));

vi.mock("../components/common/Pagination.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/common/LedgerSummaryCards.jsx", () => ({
  default: () => <div data-testid="ledger-cards" />,
}));

vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/payments/RecordPaymentModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/payments/EditPaymentModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/payments/AppliedAllocationsModal.jsx", () => ({
  default: () => null,
}));

import * as paymentsApi from "../api/payments.js";

const setup = () =>
  render(
    <MemoryRouter initialEntries={["/admin/ledger/payments"]}>
      <Routes>
        <Route path="/admin/ledger/payments" element={<PaymentsPage />} />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("PaymentsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paymentsApi.getUnallocated.mockResolvedValue({
      data: { data: [], total: 0, pages: 1 },
    });
  });

  it("renders Payments heading", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /payments/i }),
      ).toBeInTheDocument();
    });
  });

  it("renders Record Payment button", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /record payment/i }),
      ).toBeInTheDocument();
    });
  });

  it("calls getUnallocated on mount", async () => {
    setup();
    await waitFor(() => {
      expect(paymentsApi.getUnallocated).toHaveBeenCalled();
    });
  });

  it("renders the ledger summary cards", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByTestId("ledger-cards")).toBeInTheDocument();
    });
  });

  it("shows empty state when no payments", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByText(/no recorded payments found/i),
      ).toBeInTheDocument();
    });
  });

  it("shows error alert when API fails", async () => {
    paymentsApi.getUnallocated.mockRejectedValue(new Error("Network error"));
    setup();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });
});

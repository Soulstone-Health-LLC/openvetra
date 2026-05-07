import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LedgerSummaryCards from "../components/common/LedgerSummaryCards.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/invoices.js", () => ({
  getLedgerSummary: vi.fn(),
}));

import * as invoicesApi from "../api/invoices.js";

const mockSummary = {
  unposted_count: 3,
  unposted_sum: 450.0,
  outstanding_charges_count: 7,
  outstanding_charges_sum: 1200.5,
  unallocated_payments_count: 2,
  unallocated_payments_sum: 300.0,
  outstanding_balance: 900.5,
  clients_with_balances_count: 4,
};

const setup = (props = {}) =>
  render(
    <MemoryRouter>
      <LedgerSummaryCards {...props} />
    </MemoryRouter>,
  );

describe("LedgerSummaryCards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invoicesApi.getLedgerSummary.mockResolvedValue({ data: mockSummary });
  });

  it("calls getLedgerSummary on mount", async () => {
    setup();
    await waitFor(() => {
      expect(invoicesApi.getLedgerSummary).toHaveBeenCalled();
    });
  });

  it("renders Outstanding Balance card", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByText(/outstanding balance/i)).toBeInTheDocument();
    });
  });

  it("renders Unposted Charges card", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByText(/unposted charges/i)).toBeInTheDocument();
    });
  });

  it("renders Outstanding Charges card", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByText(/outstanding charges/i)).toBeInTheDocument();
    });
  });

  it("renders Unallocated Payments card", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByText(/unallocated payments/i)).toBeInTheDocument();
    });
  });

  it("displays formatted currency values", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByText("$900.50")).toBeInTheDocument();
    });
  });

  it("refetches when refreshKey changes", async () => {
    const { rerender } = setup({ refreshKey: 0 });
    await waitFor(() => {
      expect(invoicesApi.getLedgerSummary).toHaveBeenCalledTimes(1);
    });
    rerender(
      <MemoryRouter>
        <LedgerSummaryCards refreshKey={1} />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(invoicesApi.getLedgerSummary).toHaveBeenCalledTimes(2);
    });
  });
});

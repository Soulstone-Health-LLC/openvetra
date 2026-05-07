import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LedgerPage from "../pages/admin/ledger/LedgerPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/invoices.js", () => ({
  getLedgerSummary: vi.fn(),
  getBalances: vi.fn(),
}));

// Stub out the LedgerSummaryCards component to avoid complex setup
vi.mock("../components/common/LedgerSummaryCards.jsx", () => ({
  default: () => <div data-testid="ledger-summary-cards">Summary Cards</div>,
}));

import * as invoicesApi from "../api/invoices.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockBalances = [
  {
    client_id: "c1",
    client: {
      first_name: "Alice",
      last_name: "Brown",
      email: "alice@example.com",
    },
    total_charges: 500,
    total_payments: 200,
    balance_due: 300,
  },
  {
    client_id: "c2",
    client: { first_name: "Bob", last_name: "White", email: "bob@example.com" },
    total_charges: 150,
    total_payments: 0,
    balance_due: 150,
  },
];

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <LedgerPage />
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("LedgerPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the Ledger heading", () => {
    invoicesApi.getBalances.mockReturnValue(new Promise(() => {}));
    setup();
    expect(
      screen.getByRole("heading", { name: /ledger/i }),
    ).toBeInTheDocument();
  });

  it("renders the summary cards slot", () => {
    invoicesApi.getBalances.mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByTestId("ledger-summary-cards")).toBeInTheDocument();
  });

  it("renders client balance rows after load", async () => {
    invoicesApi.getBalances.mockResolvedValue({ data: mockBalances });
    setup();

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: /alice brown/i }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("link", { name: /bob white/i }),
    ).toBeInTheDocument();
  });

  it("shows the outstanding balances table", async () => {
    invoicesApi.getBalances.mockResolvedValue({ data: mockBalances });
    setup();

    await waitFor(() => {
      expect(
        screen.getByRole("table", { name: /outstanding balances/i }),
      ).toBeInTheDocument();
    });
  });

  it("shows empty state when no outstanding balances", async () => {
    invoicesApi.getBalances.mockResolvedValue({ data: [] });
    setup();

    await waitFor(() => {
      expect(screen.getByText(/no outstanding balances/i)).toBeInTheDocument();
    });
  });

  it("shows an error alert when balances load fails", async () => {
    invoicesApi.getBalances.mockRejectedValue(new Error("Network error"));
    setup();

    await waitFor(() => {
      expect(
        screen.getByText(/failed to load outstanding balances/i),
      ).toBeInTheDocument();
    });
  });
});

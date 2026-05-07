import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PostedChargesPage from "../pages/admin/ledger/PostedChargesPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/charges.js", () => ({
  getCharges: vi.fn(),
  correctCharge: vi.fn(),
  postAll: vi.fn(),
}));

vi.mock("../api/serviceItems.js", () => ({
  autoAllocate: vi.fn(),
}));

vi.mock("../api/vaccinations.js", () => ({
  autoAllocate: vi.fn(),
}));

vi.mock("../api/prescriptions.js", () => ({
  autoAllocate: vi.fn(),
}));

vi.mock("../api/labOrders.js", () => ({
  autoAllocate: vi.fn(),
}));

vi.mock("../api/allocations.js", () => ({
  create: vi.fn(),
  getSummary: vi.fn(),
  autoAllocate: vi.fn(),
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

vi.mock("../components/common/PatientSearchInput.jsx", () => ({
  default: ({ onSelect }) => (
    <input
      data-testid="patient-search"
      placeholder="Search patient"
      onChange={(e) => onSelect && onSelect({ _id: "p1", name: e.target.value })}
    />
  ),
}));

vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/common/Pagination.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/common/LedgerSummaryCards.jsx", () => ({
  default: () => <div data-testid="ledger-cards" />,
}));

vi.mock("../components/common/CorrectChargeModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/common/AllocateModal.jsx", () => ({
  default: () => null,
}));

import * as chargesApi from "../api/charges.js";

const setup = () =>
  render(
    <MemoryRouter initialEntries={["/admin/ledger/posted"]}>
      <Routes>
        <Route path="/admin/ledger/posted" element={<PostedChargesPage />} />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("PostedChargesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chargesApi.getCharges.mockResolvedValue({
      data: { data: [], total: 0, pages: 1 },
    });
  });

  it("renders Posted Charges heading", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /posted charges/i }),
      ).toBeInTheDocument();
    });
  });

  it("calls getCharges on mount", async () => {
    setup();
    await waitFor(() => {
      expect(chargesApi.getCharges).toHaveBeenCalled();
    });
  });

  it("renders the ledger summary cards", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByTestId("ledger-cards")).toBeInTheDocument();
    });
  });

  it("shows empty charges state", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByText(/no charges match your filters/i),
      ).toBeInTheDocument();
    });
  });

  it("shows error alert when API fails", async () => {
    chargesApi.getCharges.mockRejectedValue(new Error("Network error"));
    setup();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });
});

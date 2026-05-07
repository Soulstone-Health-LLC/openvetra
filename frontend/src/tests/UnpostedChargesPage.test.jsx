import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import UnpostedChargesPage from "../pages/admin/ledger/UnpostedChargesPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/charges.js", () => ({
  getUnposted: vi.fn(),
  postAll: vi.fn(),
}));

vi.mock("../api/serviceItems.js", () => ({
  update: vi.fn(),
  post: vi.fn(),
}));

vi.mock("../api/vaccinations.js", () => ({
  update: vi.fn(),
  post: vi.fn(),
}));

vi.mock("../api/prescriptions.js", () => ({
  update: vi.fn(),
  post: vi.fn(),
}));

vi.mock("../api/labOrders.js", () => ({
  update: vi.fn(),
  post: vi.fn(),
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

vi.mock("../components/common/Pagination.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/common/LedgerSummaryCards.jsx", () => ({
  default: () => <div data-testid="ledger-cards" />,
}));

vi.mock("../components/visits/ServiceModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/VaccinationModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/PrescriptionModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/LabOrderModal.jsx", () => ({
  default: () => null,
}));

import * as chargesApi from "../api/charges.js";

const setup = () =>
  render(
    <MemoryRouter initialEntries={["/admin/ledger/unposted"]}>
      <Routes>
        <Route path="/admin/ledger/unposted" element={<UnpostedChargesPage />} />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("UnpostedChargesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chargesApi.getUnposted.mockResolvedValue({
      data: { data: [], total: 0, pages: 1 },
    });
  });

  it("renders Unposted Charges heading", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /unposted charges/i }),
      ).toBeInTheDocument();
    });
  });

  it("calls getUnposted on mount", async () => {
    setup();
    await waitFor(() => {
      expect(chargesApi.getUnposted).toHaveBeenCalled();
    });
  });

  it("renders ledger summary cards", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByTestId("ledger-cards")).toBeInTheDocument();
    });
  });

  it("shows empty unposted items state", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByText(/all items have been posted/i),
      ).toBeInTheDocument();
    });
  });

  it("shows error alert when API fails", async () => {
    chargesApi.getUnposted.mockRejectedValue(new Error("Server error"));
    setup();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });
});

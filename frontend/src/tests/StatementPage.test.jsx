import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import StatementPage from "../pages/admin/ledger/StatementPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/invoices.js", () => ({
  getClientStatement: vi.fn(),
  getPatientStatement: vi.fn(),
  getClientStatementPDF: vi.fn(),
  getPatientStatementPDF: vi.fn(),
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

import * as invoicesApi from "../api/invoices.js";

const mockStatementData = {
  client: { _id: "c1", first_name: "John", last_name: "Doe" },
  charges: [],
  payments: [],
  summary: { totalCharged: 0, totalPaid: 0, balance: 0 },
};

const setupClient = () =>
  render(
    <MemoryRouter initialEntries={["/admin/ledger/statement/client/c1"]}>
      <Routes>
        <Route
          path="/admin/ledger/statement/client/:clientId"
          element={<StatementPage />}
        />
        <Route path="/admin/ledger" element={<div>Ledger</div>} />
      </Routes>
    </MemoryRouter>,
  );

const setupPatient = () =>
  render(
    <MemoryRouter initialEntries={["/admin/ledger/statement/patient/p1"]}>
      <Routes>
        <Route
          path="/admin/ledger/statement/patient/:patientId"
          element={<StatementPage />}
        />
        <Route path="/admin/ledger" element={<div>Ledger</div>} />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("StatementPage — client statement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invoicesApi.getClientStatement.mockResolvedValue({ data: mockStatementData });
  });

  it("renders Statement heading", async () => {
    setupClient();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /statement/i }),
      ).toBeInTheDocument();
    });
  });

  it("calls getClientStatement on mount", async () => {
    setupClient();
    await waitFor(() => {
      expect(invoicesApi.getClientStatement).toHaveBeenCalledWith("c1", expect.any(Object));
    });
  });

  it("renders statement filters form", async () => {
    setupClient();
    await waitFor(() => {
      expect(
        document.querySelector('[aria-label="Statement filters"]'),
      ).toBeInTheDocument();
    });
  });

  it("shows error alert when API fails", async () => {
    invoicesApi.getClientStatement.mockRejectedValue(new Error("Load failed"));
    setupClient();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });
});

describe("StatementPage — patient statement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invoicesApi.getPatientStatement.mockResolvedValue({
      data: {
        patient: { _id: "p1", name: "Buddy" },
        charges: [],
        payments: [],
        summary: { totalCharged: 0, totalPaid: 0, balance: 0 },
      },
    });
  });

  it("calls getPatientStatement on mount", async () => {
    setupPatient();
    await waitFor(() => {
      expect(invoicesApi.getPatientStatement).toHaveBeenCalledWith("p1", expect.any(Object));
    });
  });
});

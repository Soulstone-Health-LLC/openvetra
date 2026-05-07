import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ReportRunPage from "../pages/admin/reports/ReportRunPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/reports.js", () => ({
  getAppointments: vi.fn(),
  getVaccinationsDue: vi.fn(),
  getPrescriptionsDue: vi.fn(),
  getPatientActivity: vi.fn(),
  getTopDiagnoses: vi.fn(),
  getVaccinationsRendered: vi.fn(),
  getPrescriptionsRendered: vi.fn(),
  getLabOrdersRendered: vi.fn(),
  getServicesRendered: vi.fn(),
  getUnpostedCharges: vi.fn(),
  getOutstandingCharges: vi.fn(),
  getPaymentsReport: vi.fn(),
  getAuditLog: vi.fn(),
}));

vi.mock("../api/locations.js", () => ({
  getAll: vi.fn(),
}));

vi.mock("../api/users.js", () => ({
  getAll: vi.fn(),
}));

vi.mock("../api/persons.js", () => ({
  getAll: vi.fn(),
}));

vi.mock("../hooks/useAuth.js", () => ({
  useAuth: () => ({ user: { _id: "u1", app_role: "admin" } }),
}));

vi.mock("../components/common/Pagination.jsx", () => ({
  default: () => null,
}));

vi.mock("../utils/csvExport.js", () => ({
  exportToCsv: vi.fn(),
}));

import * as reportsApi from "../api/reports.js";
import * as locationsApi from "../api/locations.js";
import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

const setup = (reportType) =>
  render(
    <MemoryRouter initialEntries={[`/admin/reports/${reportType}`]}>
      <Routes>
        <Route path="/admin/reports/:reportType" element={<ReportRunPage />} />
        <Route path="/admin/reports" element={<div>Reports</div>} />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("ReportRunPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    locationsApi.getAll.mockResolvedValue({ data: [] });
    usersApi.getAll.mockResolvedValue({ data: [] });
    personsApi.getAll.mockResolvedValue({ data: [] });
    reportsApi.getAppointments.mockResolvedValue({
      data: { data: [], total: 0, pages: 1 },
    });
  });

  it("renders Appointments Report heading for appointments report type", async () => {
    setup("appointments");
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /appointments report/i }),
      ).toBeInTheDocument();
    });
  });

  it("renders filter form for appointments report", async () => {
    setup("appointments");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /run report/i })).toBeInTheDocument();
    });
  });

  it("calls getAppointments after run when appointments report type", async () => {
    const user = userEvent.setup();
    setup("appointments");
    // Click "Run Report" to trigger the API call
    const runBtn = await screen.findByRole("button", { name: /run report/i });
    await user.click(runBtn);
    await waitFor(() => {
      expect(reportsApi.getAppointments).toHaveBeenCalled();
    });
  });

  it("shows 'Report not found' for unknown report type", async () => {
    setup("unknown-report-xyz");
    await waitFor(() => {
      expect(screen.getByText(/not found/i)).toBeInTheDocument();
    });
  });

  it("renders breadcrumb Back to Reports link", async () => {
    setup("appointments");
    await waitFor(() => {
      expect(screen.getByRole("link", { name: /reports/i })).toBeInTheDocument();
    });
  });

  it("renders Vaccinations Overdue heading for that report type", async () => {
    reportsApi.getVaccinationsDue.mockResolvedValue({
      data: { data: [], total: 0, pages: 1 },
    });
    setup("vaccinations-overdue");
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /vaccinations overdue/i }),
      ).toBeInTheDocument();
    });
  });
});

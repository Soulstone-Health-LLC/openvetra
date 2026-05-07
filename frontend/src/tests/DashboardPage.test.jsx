import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DashboardPage from "../pages/admin/DashboardPage.jsx";

// ─── API mocks ────────────────────────────────────────────────────────────────

vi.mock("../api/dashboard.js", () => ({
  getStats: vi.fn(),
}));
vi.mock("../api/invoices.js", () => ({
  getLedgerSummary: vi.fn(),
  getDashboard: vi.fn(),
  getBalances: vi.fn(),
}));

// Stub out the AppointmentFormModal to avoid bootstrap dependency in jsdom
vi.mock("../components/appointments/AppointmentFormModal.jsx", () => ({
  default: () => null,
}));

import * as dashboardApi from "../api/dashboard.js";
import * as invoicesApi from "../api/invoices.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const todayAt = (hours, minutes = 0) => {
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
};

const mockStats = {
  activePatients: 2,
  todayAppointments: 2,
  vaccinationsDue: 2,
  openVisits: 1,
  newPatientsThisMonth: 1,
  appointmentsRemaining: 3,
  overdueVaccinations: 1,
  visitsOpenedToday: 1,
  cancelledOrNoShow: 0,
};

const mockTodayAppts = [
  {
    _id: "a1",
    patient: { _id: "p1", name: "Max" },
    scheduled_at: todayAt(10),
    appointment_type: "sick",
    status: "checked-in",
    reason: "Vomiting",
  },
  {
    _id: "a2",
    patient: { _id: "p2", name: "Luna" },
    scheduled_at: todayAt(14, 30),
    appointment_type: "vaccine",
    status: "in-progress",
    reason: "Puppy vaccines",
  },
];

const mockLedgerResponse = {
  data: {
    unposted_sum: 0,
    outstanding_charges_sum: 0,
    outstanding_balance: 0,
    clients_with_balances_count: 0,
    unposted_count: 0,
    outstanding_charges_count: 0,
    unallocated_payments_count: 0,
    unallocated_payments_sum: 0,
  },
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  );

const resolvedApis = (overrides = {}) => {
  dashboardApi.getStats.mockResolvedValue({
    data: {
      stats: overrides.stats ?? mockStats,
      todayAppts: overrides.todayAppts ?? mockTodayAppts,
      appointmentsByDay: [],
      appointmentsByType: [],
      paymentsByDay: [],
      revenueByCategory: [],
      billingThisMonth: { chargesTotal: 0, paymentsTotal: 0 },
    },
  });
  invoicesApi.getLedgerSummary.mockResolvedValue(mockLedgerResponse);
};

const waitForLoad = () =>
  waitFor(() =>
    expect(screen.queryByText(/loading…/i)).not.toBeInTheDocument(),
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the page heading", () => {
    resolvedApis();
    setup();
    expect(
      screen.getByRole("heading", { name: /dashboard/i }),
    ).toBeInTheDocument();
  });

  it("shows a loading indicator initially", () => {
    dashboardApi.getStats.mockReturnValue(new Promise(() => {}));
    invoicesApi.getLedgerSummary.mockReturnValue(new Promise(() => {}));

    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("displays stat card labels", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(screen.getByText(/active patients/i)).toBeInTheDocument();
    expect(screen.getByText(/today's appointments/i)).toBeInTheDocument();
    expect(screen.getByText(/vaccinations due/i)).toBeInTheDocument();
    expect(screen.getByText(/open visits/i)).toBeInTheDocument();
  });

  it("shows correct active patient count", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const label = screen.getByText(/active patients/i);
    const value = label.closest(".card-body").querySelector(".fs-3");
    expect(value).toHaveTextContent("2");
  });

  it("shows correct today's appointment count", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const label = screen.getByText(/today's appointments/i);
    const value = label.closest(".card-body").querySelector(".fs-3");
    expect(value).toHaveTextContent("2");
  });

  it("shows correct vaccinations due count", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const label = screen.getByText(/vaccinations due/i);
    const value = label.closest(".card-body").querySelector(".fs-3");
    expect(value).toHaveTextContent("2");
  });

  it("shows correct open visits count", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const label = screen.getByText(/open visits/i);
    const value = label.closest(".card-body").querySelector(".fs-3");
    expect(value).toHaveTextContent("1");
  });

  it("renders today's appointments table with patient names", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(
      screen.getByRole("table", { name: /today's appointments/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /max/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /luna/i })).toBeInTheDocument();
  });

  it("renders appointment statuses in the table", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    // capitalize("checked-in") → "Checked-in"
    expect(screen.getByText("Checked-in")).toBeInTheDocument();
    // capitalize("in-progress") → "In-progress"
    expect(screen.getByText("In-progress")).toBeInTheDocument();
  });

  it("shows appointment reason text", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(screen.getByText(/vomiting/i)).toBeInTheDocument();
    expect(screen.getByText(/puppy vaccines/i)).toBeInTheDocument();
  });

  it("shows empty state when no appointments today", async () => {
    resolvedApis({ todayAppts: [] });
    setup();
    await waitForLoad();

    expect(
      screen.getByText(/no appointments scheduled for today/i),
    ).toBeInTheDocument();
  });

  it("shows error message when API call fails", async () => {
    dashboardApi.getStats.mockRejectedValue(new Error("Network Error"));
    invoicesApi.getLedgerSummary.mockRejectedValue(new Error("Network Error"));

    setup();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(
      screen.getByText(/failed to load dashboard data/i),
    ).toBeInTheDocument();
  });

  it("cancelled appointment appears in today's schedule table", async () => {
    const cancelledAppt = {
      _id: "a3",
      patient: { _id: "p1", name: "Max" },
      scheduled_at: todayAt(11),
      appointment_type: "wellness",
      status: "cancelled",
      reason: "Owner cancelled",
    };
    resolvedApis({
      stats: { ...mockStats, todayAppointments: 2, cancelledOrNoShow: 1 },
      todayAppts: [...mockTodayAppts, cancelledAppt],
    });

    setup();
    await waitForLoad();

    // The cancelled appointment is shown in the table
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    // The stat card still shows the server-computed count (2 active)
    const label = screen.getByText(/today's appointments/i);
    const value = label.closest(".card-body").querySelector(".fs-3");
    expect(value).toHaveTextContent("2");
  });
});

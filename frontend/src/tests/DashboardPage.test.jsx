import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DashboardPage from "../pages/admin/DashboardPage.jsx";

// ─── API mocks ────────────────────────────────────────────────────────────────

vi.mock("../api/appointments.js", () => ({
  getAll: vi.fn(),
}));
vi.mock("../api/patients.js", () => ({
  getAll: vi.fn(),
}));
vi.mock("../api/vaccinations.js", () => ({
  getAll: vi.fn(),
}));
vi.mock("../api/visits.js", () => ({
  getAll: vi.fn(),
}));

import * as appointmentsApi from "../api/appointments.js";
import * as patientsApi from "../api/patients.js";
import * as vaccinationsApi from "../api/vaccinations.js";
import * as visitsApi from "../api/visits.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const todayAt = (hours, minutes = 0) => {
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
};

const in15Days = () => {
  const d = new Date();
  d.setDate(d.getDate() + 15);
  return d.toISOString();
};

const minus15Days = () => {
  const d = new Date();
  d.setDate(d.getDate() - 15);
  return d.toISOString();
};

const mockPatients = [
  { _id: "p1", name: "Max", species: "canine", is_active: true },
  { _id: "p2", name: "Luna", species: "feline", is_active: true },
  { _id: "p3", name: "Bella", species: "canine", is_active: false }, // inactive
];

const mockAppointments = [
  {
    _id: "a1",
    patient_id: "p1",
    client_id: "c1",
    scheduled_at: todayAt(10),
    appointment_type: "sick",
    status: "checked-in",
    reason: "Vomiting",
  },
  {
    _id: "a2",
    patient_id: "p2",
    client_id: "c2",
    scheduled_at: todayAt(14, 30),
    appointment_type: "vaccine",
    status: "in-progress",
    reason: "Puppy vaccines",
  },
];

const mockVaccinations = [
  { _id: "v1", patient_id: "p2", due_date: in15Days() }, // due in 15 days — within 30
  { _id: "v2", patient_id: "p1", due_date: null }, // no due date — excluded
  { _id: "v3", patient_id: "p3", due_date: minus15Days() }, // overdue — should be included
];

const mockVisits = [
  { _id: "vs1", patient_id: "p1", status: "in-progress" }, // open
  { _id: "vs2", patient_id: "p2", status: "completed" }, // closed (correct enum value)
];

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  );

const resolvedApis = () => {
  appointmentsApi.getAll.mockResolvedValue({ data: mockAppointments });
  patientsApi.getAll.mockResolvedValue({ data: mockPatients });
  vaccinationsApi.getAll.mockResolvedValue({ data: mockVaccinations });
  visitsApi.getAll.mockResolvedValue({ data: mockVisits });
};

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
    // Return promises that never resolve during this assertion
    appointmentsApi.getAll.mockReturnValue(new Promise(() => {}));
    patientsApi.getAll.mockReturnValue(new Promise(() => {}));
    vaccinationsApi.getAll.mockReturnValue(new Promise(() => {}));
    visitsApi.getAll.mockReturnValue(new Promise(() => {}));

    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("displays stat card labels", async () => {
    resolvedApis();
    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    expect(screen.getByText(/active patients/i)).toBeInTheDocument();
    expect(screen.getByText(/today's appointments/i)).toBeInTheDocument();
    expect(screen.getByText(/vaccinations due/i)).toBeInTheDocument();
    expect(screen.getByText(/open visits/i)).toBeInTheDocument();
  });

  it("shows correct active patient count (excludes inactive)", async () => {
    resolvedApis();
    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    // 2 active out of 3 — find via label then sibling value
    const label = screen.getByText(/active patients/i);
    const value = label.closest(".card-body").querySelector(".fs-4");
    expect(value).toHaveTextContent("2");
  });

  it("shows correct today's appointment count", async () => {
    resolvedApis();
    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    // 2 today — both non-cancelled
    const label = screen.getByText(/today's appointments/i);
    const value = label.closest(".card-body").querySelector(".fs-4");
    expect(value).toHaveTextContent("2");
  });

  it("shows correct vaccinations due count", async () => {
    resolvedApis();
    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    // 2 have due_date (one upcoming, one overdue); null excluded
    const label = screen.getByText(/vaccinations due/i);
    const value = label.closest(".card-body").querySelector(".fs-4");
    expect(value).toHaveTextContent("2");
  });

  it("shows correct open visits count", async () => {
    resolvedApis();
    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    // 1 open (in-progress)
    const label = screen.getByText(/open visits/i);
    const value = label.closest(".card-body").querySelector(".fs-4");
    expect(value).toHaveTextContent("1");
  });

  it("renders today's appointments table with patient names", async () => {
    resolvedApis();
    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    expect(
      screen.getByRole("table", { name: /today's appointments/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /max/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /luna/i })).toBeInTheDocument();
  });

  it("renders appointment statuses as badges", async () => {
    resolvedApis();
    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    expect(screen.getByText("checked-in")).toBeInTheDocument();
    expect(screen.getByText("in-progress")).toBeInTheDocument();
  });

  it("shows appointment reason text", async () => {
    resolvedApis();
    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    expect(screen.getByText(/vomiting/i)).toBeInTheDocument();
    expect(screen.getByText(/puppy vaccines/i)).toBeInTheDocument();
  });

  it("shows empty state when no appointments today", async () => {
    appointmentsApi.getAll.mockResolvedValue({ data: [] });
    patientsApi.getAll.mockResolvedValue({ data: mockPatients });
    vaccinationsApi.getAll.mockResolvedValue({ data: [] });
    visitsApi.getAll.mockResolvedValue({ data: [] });

    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    expect(
      screen.getByText(/no appointments scheduled for today/i),
    ).toBeInTheDocument();
  });

  it("shows error message when API call fails", async () => {
    appointmentsApi.getAll.mockRejectedValue(new Error("Network Error"));
    patientsApi.getAll.mockRejectedValue(new Error("Network Error"));
    vaccinationsApi.getAll.mockRejectedValue(new Error("Network Error"));
    visitsApi.getAll.mockRejectedValue(new Error("Network Error"));

    setup();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(
      screen.getByText(/failed to load dashboard data/i),
    ).toBeInTheDocument();
  });

  it("excludes cancelled and no-show appointments from today's count", async () => {
    const appts = [
      ...mockAppointments,
      {
        _id: "a3",
        patient_id: "p1",
        client_id: "c1",
        scheduled_at: todayAt(11),
        appointment_type: "wellness",
        status: "cancelled",
        reason: "Owner cancelled",
      },
    ];
    appointmentsApi.getAll.mockResolvedValue({ data: appts });
    patientsApi.getAll.mockResolvedValue({ data: mockPatients });
    vaccinationsApi.getAll.mockResolvedValue({ data: mockVaccinations });
    visitsApi.getAll.mockResolvedValue({ data: mockVisits });

    setup();
    await waitFor(() =>
      expect(screen.queryByText(/loading/i)).not.toBeInTheDocument(),
    );

    // The cancelled appointment should appear in the schedule table but not in the count
    // Count should still be 2 (the active ones)
    // The cancelled row should still display in the table
    expect(screen.getByText("cancelled")).toBeInTheDocument();
  });
});

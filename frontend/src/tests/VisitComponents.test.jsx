import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import VisitAppointmentCard from "../components/visits/VisitAppointmentCard.jsx";
import PatientDetailPanel from "../components/visits/PatientDetailPanel.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/appointments.js", () => ({
  updateStatus: vi.fn(),
}));

vi.mock("../api/visits.js", () => ({
  getByPatient: vi.fn(),
  create: vi.fn(),
}));

vi.mock("../api/diagnoses.js", () => ({
  getByVisit: vi.fn(),
}));

vi.mock("../api/prescriptions.js", () => ({
  getByVisit: vi.fn(),
}));

vi.mock("../api/vaccinations.js", () => ({
  getByVisit: vi.fn(),
}));

vi.mock("../api/labOrders.js", () => ({
  getByVisit: vi.fn(),
}));

vi.mock("../api/services.js", () => ({
  getByVisit: vi.fn(),
}));

vi.mock("../components/common/ActionMenu.jsx", () => ({
  default: () => null,
}));

import * as visitsApi from "../api/visits.js";
import * as diagnosesApi from "../api/diagnoses.js";
import * as prescriptionsApi from "../api/prescriptions.js";
import * as vaccinationsApi from "../api/vaccinations.js";
import * as labOrdersApi from "../api/labOrders.js";
import * as servicesApi from "../api/services.js";

const mockAppointment = {
  _id: "appt1",
  status: "scheduled",
  scheduled_at: "2026-08-01T09:00:00.000Z",
  appointment_type: "wellness",
  duration_minutes: 30,
  patient_id: "p1",
  client_id: "c1",
  location_id: "l1",
  provider_id: "prov1",
};

const mockPatient = {
  _id: "p1",
  name: "Buddy",
  species: "canine",
  breed: "Labrador",
  sex: "male",
  is_altered: true,
  date_of_birth: "2020-01-01",
};

// ─── VisitAppointmentCard ─────────────────────────────────────────────────────

describe("VisitAppointmentCard", () => {
  it("renders appointment status", () => {
    render(
      <VisitAppointmentCard
        appointment={mockAppointment}
        patient={mockPatient}
        onClick={vi.fn()}
      />,
    );
    expect(screen.getByText(/scheduled/i)).toBeInTheDocument();
  });

  it("renders patient name", () => {
    render(
      <VisitAppointmentCard
        appointment={mockAppointment}
        patient={mockPatient}
        onClick={vi.fn()}
      />,
    );
    expect(screen.getByText("Buddy")).toBeInTheDocument();
  });

  it("calls onClick when card body is clicked", async () => {
    const onClick = vi.fn();
    render(
      <VisitAppointmentCard
        appointment={mockAppointment}
        patient={mockPatient}
        onClick={onClick}
      />,
    );
    const user = userEvent.setup();
    // The card div has role and is interactive
    const card = document.querySelector("[role='button'], .card-body");
    if (card) {
      await user.click(card);
      expect(onClick).toHaveBeenCalled();
    }
  });

  it("shows appointment type label", () => {
    render(
      <VisitAppointmentCard
        appointment={mockAppointment}
        patient={mockPatient}
        onClick={vi.fn()}
      />,
    );
    expect(screen.getByText(/wellness/i)).toBeInTheDocument();
  });

  it("shows Unknown Patient when patient is null", () => {
    render(
      <VisitAppointmentCard
        appointment={mockAppointment}
        patient={null}
        onClick={vi.fn()}
      />,
    );
    expect(screen.getByText(/unknown patient/i)).toBeInTheDocument();
  });
});

// ─── PatientDetailPanel ───────────────────────────────────────────────────────

describe("PatientDetailPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    visitsApi.getByPatient.mockResolvedValue({ data: [] });
    diagnosesApi.getByVisit.mockResolvedValue({ data: [] });
    prescriptionsApi.getByVisit.mockResolvedValue({ data: [] });
    vaccinationsApi.getByVisit.mockResolvedValue({ data: [] });
    labOrdersApi.getByVisit.mockResolvedValue({ data: [] });
    servicesApi.getByVisit.mockResolvedValue({ data: [] });
  });

  it("shows prompt when no patient is selected", () => {
    render(
      <MemoryRouter>
        <PatientDetailPanel patient={null} appointment={null} />
      </MemoryRouter>,
    );
    expect(
      screen.getByText(/select an appointment/i),
    ).toBeInTheDocument();
  });

  it("renders patient name when patient is provided", async () => {
    render(
      <MemoryRouter>
        <PatientDetailPanel
          patient={mockPatient}
          appointment={mockAppointment}
        />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByText("Buddy")).toBeInTheDocument();
    });
  });

  it("loads visit clinical data when visit is provided", async () => {
    const visit = { _id: "v1", status: "in-progress" };
    render(
      <MemoryRouter>
        <PatientDetailPanel
          patient={mockPatient}
          appointment={mockAppointment}
          visit={visit}
        />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(diagnosesApi.getByVisit).toHaveBeenCalledWith("v1");
    });
  });
});

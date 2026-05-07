import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PatientDetailPage from "../pages/admin/patients/PatientDetailPage.jsx";

// ─── API mocks ────────────────────────────────────────────────────────────────

vi.mock("../api/patients.js", () => ({
  getById: vi.fn(),
  getTimeline: vi.fn(),
  markDeceased: vi.fn(),
  update: vi.fn(),
}));
vi.mock("../api/clients.js", () => ({
  getById: vi.fn(),
}));
vi.mock("../api/locations.js", () => ({
  getById: vi.fn(),
}));
vi.mock("../api/appointments.js", () => ({
  getByPatient: vi.fn(),
  getAll: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateStatus: vi.fn(),
  remove: vi.fn(),
  getById: vi.fn(),
}));
vi.mock("../api/charges.js", () => ({
  getChargesByPatient: vi.fn(),
  getUnposted: vi.fn(),
  getCharges: vi.fn(),
  getChargeById: vi.fn(),
  correctCharge: vi.fn(),
  postAll: vi.fn(),
}));

// Stub bootstrap-dependent modal components to avoid jsdom issues
vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/common/CorrectChargeModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/common/AllocateModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/appointments/AppointmentFormModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/visits/DiagnosisModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/visits/PrescriptionModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/visits/LabOrderModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/visits/VaccinationModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/visits/ServiceModal.jsx", () => ({
  default: () => null,
}));

import * as patientsApi from "../api/patients.js";
import * as clientsApi from "../api/clients.js";
import * as locationsApi from "../api/locations.js";
import * as appointmentsApi from "../api/appointments.js";
import * as chargesApi from "../api/charges.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockPatient = {
  _id: "p1",
  name: "Max",
  species: "canine",
  breed: "Labrador",
  sex: "male",
  is_altered: false,
  is_active: true,
  is_deceased: false,
  color: "Yellow",
  microchip_number: "1234567890",
  primary_client_id: "c1",
  additional_client_ids: [],
  location_id: "l1",
  notes: "Friendly dog",
};

const mockClient = {
  _id: "c1",
  first_name: "Jane",
  last_name: "Smith",
};

const mockLocation = { _id: "l1", name: "Main Clinic" };

const mockTimeline = {
  patient_id: "p1",
  visits: [
    {
      _id: "v1",
      visit_date: "2024-01-15T10:00:00.000Z",
      chief_complaint: "Vomiting",
      status: "in-progress",
    },
  ],
  vaccinations: [
    {
      _id: "vac1",
      vaccine_name: "Rabies",
      administered_at: "2024-01-15T10:00:00.000Z",
      due_date: "2025-01-15T00:00:00.000Z",
    },
  ],
  prescriptions: [
    {
      _id: "rx1",
      medication_name: "Amoxicillin",
      dosage: "10 mg/kg",
      start_date: "2024-01-15T00:00:00.000Z",
      status: "active",
    },
  ],
  diagnoses: [
    {
      _id: "dx1",
      description: "Gastroenteritis",
      diagnosed_at: "2024-01-15T00:00:00.000Z",
      status: "resolved",
    },
  ],
  lab_orders: [
    {
      _id: "lr1",
      test_name: "CBC",
      result_value: "Normal",
      units: "",
      collected_at: "2024-01-15T00:00:00.000Z",
      status: "final",
    },
  ],
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter initialEntries={["/admin/patients/p1"]}>
      <Routes>
        <Route path="/admin/patients/:id" element={<PatientDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );

const resolvedApis = () => {
  patientsApi.getById.mockResolvedValue({ data: mockPatient });
  patientsApi.getTimeline.mockResolvedValue({ data: mockTimeline });
  clientsApi.getById.mockResolvedValue({ data: mockClient });
  locationsApi.getById.mockResolvedValue({ data: mockLocation });
  appointmentsApi.getByPatient.mockResolvedValue({ data: [] });
  chargesApi.getChargesByPatient.mockResolvedValue({ data: [] });
  chargesApi.getUnposted.mockResolvedValue({
    data: { data: [], total: 0, pages: 1 },
  });
};

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("PatientDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a loading indicator initially", () => {
    patientsApi.getById.mockReturnValue(new Promise(() => {}));
    patientsApi.getTimeline.mockReturnValue(new Promise(() => {}));
    appointmentsApi.getByPatient.mockReturnValue(new Promise(() => {}));
    chargesApi.getChargesByPatient.mockReturnValue(new Promise(() => {}));
    chargesApi.getUnposted.mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders patient name as heading after load", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    expect(screen.getByRole("heading", { name: /max/i })).toBeInTheDocument();
  });

  it("renders species and breed", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    expect(screen.getByText(/canine · labrador/i)).toBeInTheDocument();
  });

  it("renders client name as a link", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    await waitFor(() => {
      expect(
        screen.getAllByRole("link", { name: /jane smith/i }).length,
      ).toBeGreaterThan(0);
    });
  });

  it("renders location name", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    await waitFor(() => {
      expect(screen.getByText(/main clinic/i)).toBeInTheDocument();
    });
  });

  it("renders the Edit button", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    expect(screen.getByRole("link", { name: /edit/i })).toBeInTheDocument();
  });

  it("shows an error alert when patient fetch fails", async () => {
    patientsApi.getById.mockRejectedValue(new Error("Not found"));
    patientsApi.getTimeline.mockRejectedValue(new Error("Not found"));
    appointmentsApi.getByPatient.mockRejectedValue(new Error("Not found"));
    chargesApi.getChargesByPatient.mockRejectedValue(new Error("Not found"));
    chargesApi.getUnposted.mockRejectedValue(new Error("Not found"));
    setup();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText(/failed to load patient/i)).toBeInTheDocument();
  });

  describe("clinical tabs", () => {
    it("renders the navigation tabs", async () => {
      resolvedApis();
      setup();
      await waitForLoad();

      expect(
        screen.getByRole("tab", { name: /overview/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /appointments/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /visits/i })).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /vaccinations/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /prescriptions/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /diagnoses/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: /lab orders/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /charges/i })).toBeInTheDocument();
    });

    it("shows overview content by default (breed, color, microchip)", async () => {
      resolvedApis();
      setup();
      await waitForLoad();

      expect(screen.getByText("1234567890")).toBeInTheDocument();
    });

    it("shows appointments tab empty state when no appointments", async () => {
      resolvedApis();
      setup();
      await waitForLoad();

      await userEvent.click(screen.getByRole("tab", { name: /appointments/i }));

      await waitFor(() => {
        expect(screen.getByText(/no appointments found/i)).toBeInTheDocument();
      });
    });

    it("shows visits when Visits tab is clicked", async () => {
      resolvedApis();
      setup();
      await waitForLoad();

      await userEvent.click(screen.getByRole("tab", { name: /visits/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("table", { name: /visits/i }),
        ).toBeInTheDocument();
      });
      expect(screen.getByText(/vomiting/i)).toBeInTheDocument();
    });

    it("shows vaccinations when Vaccinations tab is clicked", async () => {
      resolvedApis();
      setup();
      await waitForLoad();

      await userEvent.click(screen.getByRole("tab", { name: /vaccinations/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("table", { name: /vaccinations/i }),
        ).toBeInTheDocument();
      });
      expect(screen.getByText(/rabies/i)).toBeInTheDocument();
    });

    it("shows prescriptions when Prescriptions tab is clicked", async () => {
      resolvedApis();
      setup();
      await waitForLoad();

      await userEvent.click(
        screen.getByRole("tab", { name: /prescriptions/i }),
      );

      await waitFor(() => {
        expect(
          screen.getByRole("table", { name: /prescriptions/i }),
        ).toBeInTheDocument();
      });
      expect(screen.getByText(/amoxicillin/i)).toBeInTheDocument();
    });

    it("shows diagnoses when Diagnoses tab is clicked", async () => {
      resolvedApis();
      setup();
      await waitForLoad();

      await userEvent.click(screen.getByRole("tab", { name: /diagnoses/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("table", { name: /diagnoses/i }),
        ).toBeInTheDocument();
      });
      expect(screen.getByText(/gastroenteritis/i)).toBeInTheDocument();
    });

    it("shows lab orders when Lab Orders tab is clicked", async () => {
      resolvedApis();
      setup();
      await waitForLoad();

      await userEvent.click(screen.getByRole("tab", { name: /lab orders/i }));

      await waitFor(() => {
        expect(
          screen.getByRole("table", { name: /lab orders/i }),
        ).toBeInTheDocument();
      });
      expect(screen.getByText(/cbc/i)).toBeInTheDocument();
    });

    it("shows empty state in visits tab when no visits", async () => {
      patientsApi.getById.mockResolvedValue({ data: mockPatient });
      patientsApi.getTimeline.mockResolvedValue({
        data: { ...mockTimeline, visits: [] },
      });
      clientsApi.getById.mockResolvedValue({ data: mockClient });
      locationsApi.getById.mockResolvedValue({ data: mockLocation });
      appointmentsApi.getByPatient.mockResolvedValue({ data: [] });
      chargesApi.getChargesByPatient.mockResolvedValue({ data: [] });
      chargesApi.getUnposted.mockResolvedValue({
        data: { data: [], total: 0, pages: 1 },
      });

      setup();
      await waitForLoad();

      await userEvent.click(screen.getByRole("tab", { name: /visits/i }));

      await waitFor(() => {
        expect(screen.getByText(/no visit records found/i)).toBeInTheDocument();
      });
    });
  });
});

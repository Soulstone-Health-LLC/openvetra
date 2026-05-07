import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import VisitFormPage from "../pages/admin/visits/VisitFormPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/visits.js", () => ({
  getById: vi.fn(),
  update: vi.fn(),
  signOff: vi.fn(),
  reopen: vi.fn(),
  getVisitSummaryPDF: vi.fn(),
}));

vi.mock("../api/appointments.js", () => ({
  getById: vi.fn(),
  updateStatus: vi.fn(),
  update: vi.fn(),
}));

vi.mock("../api/patients.js", () => ({
  getById: vi.fn(),
}));

vi.mock("../api/clients.js", () => ({
  getById: vi.fn(),
}));

vi.mock("../api/locations.js", () => ({
  getById: vi.fn(),
}));

vi.mock("../api/users.js", () => ({
  getAll: vi.fn(),
}));

vi.mock("../api/persons.js", () => ({
  getAll: vi.fn(),
}));

vi.mock("../api/diagnoses.js", () => ({
  getByVisit: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("../api/prescriptions.js", () => ({
  getByVisit: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  post: vi.fn(),
  unpost: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("../api/vaccinations.js", () => ({
  getByVisit: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  post: vi.fn(),
  unpost: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("../api/labOrders.js", () => ({
  getByVisit: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  post: vi.fn(),
  unpost: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("../api/services.js", () => ({
  getByVisit: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  post: vi.fn(),
  unpost: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("../api/charges.js", () => ({
  getChargesByVisit: vi.fn(),
  correctCharge: vi.fn(),
}));

vi.mock("../hooks/useAuth.js", () => ({
  useAuth: () => ({ user: { _id: "u1", app_role: "admin" } }),
}));

vi.mock("../components/common/PatientCard.jsx", () => ({
  default: ({ patient }) => <div data-testid="patient-card">{patient?.name}</div>,
}));

vi.mock("../components/common/ActionMenu.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/common/ProviderPicker.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/DiagnosisModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/PrescriptionModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/VaccinationModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/LabOrderModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/ServiceModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/SoapEditor.jsx", () => ({
  default: ({ label }) => <div data-testid={`soap-${label?.toLowerCase().replace(/\s+/g, "-")}`}>{label}</div>,
}));

vi.mock("../components/appointments/AppointmentFormModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/common/CorrectChargeModal.jsx", () => ({
  default: () => null,
}));

import * as visitsApi from "../api/visits.js";
import * as patientsApi from "../api/patients.js";
import * as diagnosesApi from "../api/diagnoses.js";
import * as prescriptionsApi from "../api/prescriptions.js";
import * as vaccinationsApi from "../api/vaccinations.js";
import * as labOrdersApi from "../api/labOrders.js";
import * as servicesApi from "../api/services.js";
import * as chargesApi from "../api/charges.js";
import * as appointmentsApi from "../api/appointments.js";
import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

const mockVisit = {
  _id: "v1",
  status: "in-progress",
  visit_date: "2026-08-01T09:00:00.000Z",
  patient_id: "p1",
  appointment_id: null,
  location_id: null,
  chief_complaint: "Coughing",
};

const mockPatient = {
  _id: "p1",
  name: "Buddy",
  species: "canine",
  primary_client_id: null,
};

const setup = () =>
  render(
    <MemoryRouter initialEntries={["/admin/visits/v1"]}>
      <Routes>
        <Route path="/admin/visits/:id" element={<VisitFormPage />} />
        <Route path="/admin/visits" element={<div>Visits List</div>} />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("VisitFormPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    visitsApi.getById.mockResolvedValue({ data: mockVisit });
    patientsApi.getById.mockResolvedValue({ data: mockPatient });
    diagnosesApi.getByVisit.mockResolvedValue({ data: [] });
    prescriptionsApi.getByVisit.mockResolvedValue({ data: [] });
    vaccinationsApi.getByVisit.mockResolvedValue({ data: [] });
    labOrdersApi.getByVisit.mockResolvedValue({ data: [] });
    servicesApi.getByVisit.mockResolvedValue({ data: [] });
    chargesApi.getChargesByVisit.mockResolvedValue({ data: [] });
    appointmentsApi.getById.mockResolvedValue({ data: null });
    usersApi.getAll.mockResolvedValue({ data: [] });
    personsApi.getAll.mockResolvedValue({ data: [] });
  });

  it("shows loading spinner initially", () => {
    setup();
    expect(document.querySelector('[role="status"]')).toBeInTheDocument();
  });

  it("loads visit data from the API", async () => {
    setup();
    await waitFor(() => {
      expect(visitsApi.getById).toHaveBeenCalledWith("v1");
    });
  });

  it("renders patient card after loading", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByTestId("patient-card")).toBeInTheDocument();
    });
  });

  it("renders Chief Complaint section", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByText(/chief complaint/i)).toBeInTheDocument();
    });
  });

  it("renders SOAP Notes section", async () => {
    setup();
    await waitFor(() => {
      expect(screen.getByText(/soap notes/i)).toBeInTheDocument();
    });
  });

  it("shows error message when visit not found", async () => {
    visitsApi.getById.mockRejectedValue(new Error("Not found"));
    setup();
    await waitFor(() => {
      expect(screen.getByText(/failed to load visit/i)).toBeInTheDocument();
    });
  });
});

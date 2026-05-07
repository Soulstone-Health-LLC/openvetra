import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import VisitsPage from "../pages/admin/visits/VisitsPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/appointments.js", () => ({
  getRange: vi.fn(),
  getAll: vi.fn(),
  update: vi.fn(),
  updateStatus: vi.fn(),
}));

vi.mock("../api/visits.js", () => ({
  getAll: vi.fn(),
  create: vi.fn(),
}));

vi.mock("../api/patients.js", () => ({
  getAll: vi.fn(),
}));

vi.mock("../api/clients.js", () => ({
  getAll: vi.fn(),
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

vi.mock("../components/visits/VisitAppointmentCard.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/visits/PatientDetailPanel.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/appointments/AppointmentFormModal.jsx", () => ({
  default: () => null,
}));

import * as appointmentsApi from "../api/appointments.js";
import * as visitsApi from "../api/visits.js";
import * as patientsApi from "../api/patients.js";
import * as clientsApi from "../api/clients.js";
import * as locationsApi from "../api/locations.js";
import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

const setup = () =>
  render(
    <MemoryRouter initialEntries={["/admin/visits"]}>
      <Routes>
        <Route path="/admin/visits" element={<VisitsPage />} />
        <Route path="/admin/visits/:id" element={<div>Visit Form</div>} />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("VisitsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    appointmentsApi.getRange.mockResolvedValue({ data: [] });
    visitsApi.getAll.mockResolvedValue({ data: [] });
    patientsApi.getAll.mockResolvedValue({ data: { data: [] } });
    clientsApi.getAll.mockResolvedValue({ data: { data: [] } });
    locationsApi.getAll.mockResolvedValue({ data: [] });
    usersApi.getAll.mockResolvedValue({ data: [] });
    personsApi.getAll.mockResolvedValue({ data: [] });
  });

  it("renders Visits heading", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /visits/i }),
      ).toBeInTheDocument();
    });
  });

  it("loads appointments data on mount", async () => {
    setup();
    await waitFor(() => {
      expect(appointmentsApi.getAll).toHaveBeenCalled();
    });
  });

  it("loads visits data on mount", async () => {
    setup();
    await waitFor(() => {
      expect(visitsApi.getAll).toHaveBeenCalled();
    });
  });

  it("renders stat cards area", async () => {
    setup();
    await waitFor(() => {
      // stat cards should be present after data loads
      expect(document.querySelector(".card")).toBeInTheDocument();
    });
  });
});

import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import MyPetsPage from "../pages/portal/MyPetsPage.jsx";
import AppointmentHistoryPage from "../pages/portal/AppointmentHistoryPage.jsx";
import ActivePrescriptionsPage from "../pages/portal/ActivePrescriptionsPage.jsx";
import VaccinationHistoryPage from "../pages/portal/VaccinationHistoryPage.jsx";
import VisitSummariesPage from "../pages/portal/VisitSummariesPage.jsx";
import PetHealthSummaryPage from "../pages/portal/PetHealthSummaryPage.jsx";

vi.mock("../api/portal.js", () => ({
  getPatients: vi.fn().mockResolvedValue({ data: [] }),
  getPatientById: vi.fn(() => new Promise(() => {})),
  getClientProfile: vi.fn(() => new Promise(() => {})),
  updateClientProfile: vi.fn(() => new Promise(() => {})),
  getAppointments: vi.fn(() => new Promise(() => {})),
  getVaccinations: vi.fn(() => new Promise(() => {})),
  getVisits: vi.fn(() => new Promise(() => {})),
  getVisitSummaryPDF: vi.fn(() => new Promise(() => {})),
  getPrescriptions: vi.fn(() => new Promise(() => {})),
  getLabOrders: vi.fn(() => new Promise(() => {})),
  getDiagnoses: vi.fn(() => new Promise(() => {})),
  getServiceItems: vi.fn(() => new Promise(() => {})),
  getStatement: vi.fn(() => new Promise(() => {})),
}));

// Wrap in router in case any future child needs it
const wrap = (Component) =>
  render(
    <MemoryRouter>
      <Component />
    </MemoryRouter>,
  );

describe("Portal pages — stub renders", () => {
  it("MyPetsPage renders heading", async () => {
    wrap(MyPetsPage);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: /my pets/i }),
      ).toBeInTheDocument(),
    );
  });

  it("AppointmentHistoryPage renders heading", () => {
    wrap(AppointmentHistoryPage);
    expect(
      screen.getByRole("heading", { name: /appointments/i }),
    ).toBeInTheDocument();
  });

  it("ActivePrescriptionsPage renders heading", () => {
    wrap(ActivePrescriptionsPage);
    expect(
      screen.getByRole("heading", { name: /active prescriptions/i }),
    ).toBeInTheDocument();
  });

  it("VaccinationHistoryPage renders heading", () => {
    wrap(VaccinationHistoryPage);
    expect(
      screen.getByRole("heading", { name: /vaccination history/i }),
    ).toBeInTheDocument();
  });

  it("VisitSummariesPage renders heading", () => {
    wrap(VisitSummariesPage);
    expect(
      screen.getByRole("heading", { name: /visit summaries/i }),
    ).toBeInTheDocument();
  });

  it("PetHealthSummaryPage shows loading spinner while fetching pet", () => {
    render(
      <MemoryRouter initialEntries={["/portal/pets/abc123"]}>
        <Routes>
          <Route path="/portal/pets/:id" element={<PetHealthSummaryPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});

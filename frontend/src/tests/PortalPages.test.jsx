import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MyPetsPage from "../pages/portal/MyPetsPage.jsx";
import AppointmentHistoryPage from "../pages/portal/AppointmentHistoryPage.jsx";
import ActivePrescriptionsPage from "../pages/portal/ActivePrescriptionsPage.jsx";
import VaccinationHistoryPage from "../pages/portal/VaccinationHistoryPage.jsx";
import VisitSummariesPage from "../pages/portal/VisitSummariesPage.jsx";
import PetHealthSummaryPage from "../pages/portal/PetHealthSummaryPage.jsx";

// Wrap in router in case any future child needs it
const wrap = (Component) =>
  render(
    <MemoryRouter>
      <Component />
    </MemoryRouter>,
  );

describe("Portal pages — stub renders", () => {
  it("MyPetsPage renders heading", () => {
    wrap(MyPetsPage);
    expect(
      screen.getByRole("heading", { name: /my pets/i }),
    ).toBeInTheDocument();
  });

  it("AppointmentHistoryPage renders heading", () => {
    wrap(AppointmentHistoryPage);
    expect(
      screen.getByRole("heading", { name: /appointment history/i }),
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

  it("PetHealthSummaryPage renders heading", () => {
    wrap(PetHealthSummaryPage);
    expect(
      screen.getByRole("heading", { name: /pet health summary/i }),
    ).toBeInTheDocument();
  });
});

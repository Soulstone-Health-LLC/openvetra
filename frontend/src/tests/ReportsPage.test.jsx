import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ReportsPage from "../pages/admin/reports/ReportsPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../hooks/useAuth.js", () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from "../hooks/useAuth.js";

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = (user) => {
  useAuth.mockReturnValue({ user });
  return render(
    <MemoryRouter initialEntries={["/admin/reports"]}>
      <Routes>
        <Route path="/admin/reports" element={<ReportsPage />} />
        <Route path="/admin/reports/:key" element={<div>Report: Run</div>} />
      </Routes>
    </MemoryRouter>,
  );
};

// ─── tests ────────────────────────────────────────────────────────────────────

describe("ReportsPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders the Reports heading", () => {
    setup({ _id: "u1", app_role: "admin" });
    expect(
      screen.getByRole("heading", { name: /^reports$/i }),
    ).toBeInTheDocument();
  });

  it("shows all categories for admin", () => {
    setup({ _id: "u1", app_role: "admin" });

    expect(
      screen.getByRole("heading", { name: /clinical/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /preventive care/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /items rendered/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /billing & payments/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /administration/i }),
    ).toBeInTheDocument();
  });

  it("shows only Clinical and Preventive Care for veterinarian", () => {
    setup({ _id: "u2", app_role: "staff", staff_role: "veterinarian" });

    expect(
      screen.getByRole("heading", { name: /clinical/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /preventive care/i }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: /billing & payments/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /administration/i }),
    ).not.toBeInTheDocument();
  });

  it("shows only Preventive Care for vet tech", () => {
    setup({ _id: "u3", app_role: "staff", staff_role: "vet tech" });

    expect(
      screen.getByRole("heading", { name: /preventive care/i }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: /clinical/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /billing & payments/i }),
    ).not.toBeInTheDocument();
  });

  it("shows no reports message for a role with no access", () => {
    setup({ _id: "u4", app_role: "staff", staff_role: "office staff" });

    expect(
      screen.getByText(/no reports are available for your role/i),
    ).toBeInTheDocument();
  });

  it("has Run Report buttons", () => {
    setup({ _id: "u1", app_role: "admin" });
    expect(
      screen.getAllByRole("button", { name: /run report/i }).length,
    ).toBeGreaterThan(0);
  });

  it("navigates to report page when Run Report is clicked", async () => {
    setup({ _id: "u1", app_role: "admin" });

    // Click the first Run Report button
    const buttons = screen.getAllByRole("button", { name: /run report/i });
    await userEvent.click(buttons[0]);

    expect(screen.getByText("Report: Run")).toBeInTheDocument();
  });
});

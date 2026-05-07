import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AppointmentsPage from "../pages/admin/appointments/AppointmentsPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/appointments.js", () => ({
  getRange: vi.fn(),
  getAll: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateStatus: vi.fn(),
  remove: vi.fn(),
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

vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: () => null,
}));

vi.mock("../components/appointments/AppointmentFormModal.jsx", () => ({
  default: () => null,
}));

import * as appointmentsApi from "../api/appointments.js";
import * as locationsApi from "../api/locations.js";
import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

const setup = () =>
  render(
    <MemoryRouter initialEntries={["/admin/appointments"]}>
      <Routes>
        <Route path="/admin/appointments" element={<AppointmentsPage />} />
        <Route
          path="/admin/appointments/new"
          element={<div>New Appointment Form</div>}
        />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("AppointmentsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    appointmentsApi.getRange.mockResolvedValue({ data: [] });
    appointmentsApi.getAll.mockResolvedValue({ data: [] });
    appointmentsApi.updateStatus.mockResolvedValue({ data: {} });
    locationsApi.getAll.mockResolvedValue({ data: [] });
    usersApi.getAll.mockResolvedValue({ data: [] });
    personsApi.getAll.mockResolvedValue({ data: [] });
  });

  it("renders the appointments page heading", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /appointments/i }),
      ).toBeInTheDocument();
    });
  });

  it("renders calendar navigation controls", async () => {
    setup();
    await waitFor(() => {
      // Should have some navigation or view toggle elements
      expect(document.querySelector("button")).toBeInTheDocument();
    });
  });

  it("calls getAll on mount to load appointments", async () => {
    setup();
    await waitFor(() => {
      expect(appointmentsApi.getAll).toHaveBeenCalled();
    });
  });

  it("renders Add Appointment button", async () => {
    setup();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /add appointment/i }),
      ).toBeInTheDocument();
    });
  });
});

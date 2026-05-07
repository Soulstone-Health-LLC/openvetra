import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AppointmentFormPage from "../pages/admin/appointments/AppointmentFormPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/appointments.js", () => ({
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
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

vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: ({ title, onConfirm }) =>
    title ? (
      <div>
        <span>{title}</span>
        <button onClick={onConfirm}>Confirm</button>
      </div>
    ) : null,
}));

vi.mock("../components/common/PatientClientPicker.jsx", () => ({
  default: ({ onChange }) => (
    <div>
      <button
        onClick={() => onChange({ patient_id: "p1", client_id: "c1" })}
        data-testid="patient-client-picker"
      >
        Pick Patient
      </button>
    </div>
  ),
}));

vi.mock("../components/common/ProviderPicker.jsx", () => ({
  default: ({ onChange }) => (
    <select
      data-testid="provider-picker"
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">-- select --</option>
      <option value="prov1">Dr. Smith</option>
    </select>
  ),
}));

import * as appointmentsApi from "../api/appointments.js";
import * as patientsApi from "../api/patients.js";
import * as clientsApi from "../api/clients.js";
import * as locationsApi from "../api/locations.js";
import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

const mockRefs = () => {
  patientsApi.getAll.mockResolvedValue({ data: { data: [] } });
  clientsApi.getAll.mockResolvedValue({ data: { data: [] } });
  locationsApi.getAll.mockResolvedValue({
    data: [{ _id: "l1", name: "Main Clinic", is_active: true }],
  });
  usersApi.getAll.mockResolvedValue({ data: [] });
  personsApi.getAll.mockResolvedValue({ data: [] });
};

const setupNew = () =>
  render(
    <MemoryRouter initialEntries={["/admin/appointments/new"]}>
      <Routes>
        <Route
          path="/admin/appointments/new"
          element={<AppointmentFormPage />}
        />
        <Route
          path="/admin/appointments"
          element={<div>Appointments List</div>}
        />
      </Routes>
    </MemoryRouter>,
  );

const setupEdit = () =>
  render(
    <MemoryRouter initialEntries={["/admin/appointments/appt1"]}>
      <Routes>
        <Route
          path="/admin/appointments/:id"
          element={<AppointmentFormPage />}
        />
        <Route
          path="/admin/appointments"
          element={<div>Appointments List</div>}
        />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("AppointmentFormPage — new appointment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefs();
  });

  it("renders Schedule Appointment heading", async () => {
    setupNew();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /schedule appointment/i }),
      ).toBeInTheDocument();
    });
  });

  it("renders Back link", async () => {
    setupNew();
    await waitFor(() => {
      expect(screen.getByRole("link", { name: /back/i })).toBeInTheDocument();
    });
  });

  it("renders the form with a submit button", async () => {
    setupNew();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /schedule appointment/i }),
      ).toBeInTheDocument();
    });
  });

  it("shows validation errors when submitting empty form", async () => {
    setupNew();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /schedule appointment/i }),
      ).toBeInTheDocument();
    });
    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: /schedule appointment/i }),
    );
    await waitFor(() => {
      expect(screen.getByText(/date and time are required/i)).toBeInTheDocument();
    });
  });
});

describe("AppointmentFormPage — edit appointment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefs();
    appointmentsApi.getById.mockResolvedValue({
      data: {
        _id: "appt1",
        patient_id: "p1",
        client_id: "c1",
        location_id: "l1",
        provider_id: "prov1",
        scheduled_at: "2026-08-01T09:00:00.000Z",
        duration_minutes: 30,
        appointment_type: "wellness",
        status: "scheduled",
        reason: "",
        notes: "",
      },
    });
  });

  it("renders Edit Appointment heading", async () => {
    setupEdit();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /edit appointment/i }),
      ).toBeInTheDocument();
    });
  });

  it("loads and displays appointment data", async () => {
    setupEdit();
    await waitFor(() => {
      expect(appointmentsApi.getById).toHaveBeenCalledWith("appt1");
    });
  });

  it("renders Delete button in edit mode", async () => {
    setupEdit();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /delete/i }),
      ).toBeInTheDocument();
    });
  });
});

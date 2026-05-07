import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AppointmentFormModal from "../components/appointments/AppointmentFormModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

vi.mock("../api/appointments.js", () => ({
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  getById: vi.fn(),
}));
vi.mock("../api/patients.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/clients.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/locations.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/users.js", () => ({ getAll: vi.fn() }));
vi.mock("../api/persons.js", () => ({ getAll: vi.fn() }));

vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: ({ show, title, onConfirm, onCancel, confirmLabel }) =>
    show ? (
      <div data-testid="confirm-modal">
        <span>{title}</span>
        <button onClick={onConfirm}>{confirmLabel ?? "Confirm"}</button>
        <button onClick={onCancel}>Cancel</button>
      </div>
    ) : null,
}));

vi.mock("../components/common/PatientClientPicker.jsx", () => ({
  default: ({ patientId, clientId, onChange, errors, locked }) => (
    <div>
      {locked ? (
        <span data-testid="patient-locked">{patientId}</span>
      ) : (
        <select
          data-testid="patient-picker"
          value={patientId}
          onChange={(e) =>
            onChange({
              patient_id: e.target.value,
              client_id: e.target.value ? "client1" : "",
            })
          }
        >
          <option value="">— Select patient —</option>
          <option value="patient1">Test Patient</option>
        </select>
      )}
      {errors?.patient_id && <div>{errors.patient_id}</div>}
      {errors?.client_id && <div>{errors.client_id}</div>}
    </div>
  ),
}));

vi.mock("../components/common/ProviderPicker.jsx", () => ({
  default: ({ value, onChange, id, label }) => (
    <div>
      <label htmlFor={id}>{label ?? "Provider"}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid="provider-picker"
      >
        <option value="">— None —</option>
        <option value="user1">Dr. Smith</option>
      </select>
    </div>
  ),
}));

import * as appointmentsApi from "../api/appointments.js";
import * as patientsApi from "../api/patients.js";
import * as clientsApi from "../api/clients.js";
import * as locationsApi from "../api/locations.js";
import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

const mockLocation = { _id: "loc1", name: "Main Clinic", is_active: true };

describe("AppointmentFormModal", () => {
  const baseProps = {
    show: true,
    onClose: vi.fn(),
    onSaved: vi.fn(),
    onDeleted: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    patientsApi.getAll.mockResolvedValue({ data: { data: [] } });
    clientsApi.getAll.mockResolvedValue({ data: { data: [] } });
    locationsApi.getAll.mockResolvedValue({ data: [mockLocation] });
    usersApi.getAll.mockResolvedValue({ data: [] });
    personsApi.getAll.mockResolvedValue({ data: [] });
  });

  it("renders 'Schedule Appointment' title in create mode", async () => {
    render(<AppointmentFormModal {...baseProps} />);
    await waitFor(() =>
      expect(
        screen.getByText("Schedule Appointment", { selector: ".modal-title" }),
      ).toBeInTheDocument(),
    );
  });

  it("renders 'Edit Appointment' title in edit mode", async () => {
    appointmentsApi.getById.mockResolvedValueOnce({
      data: {
        patient_id: "patient1",
        client_id: "client1",
        location_id: "loc1",
        provider_id: "user1",
        scheduled_at: "2024-01-15T09:00:00.000Z",
        duration_minutes: 30,
        status: "scheduled",
      },
    });
    render(<AppointmentFormModal {...baseProps} appointmentId="appt1" />);
    await waitFor(() =>
      expect(screen.getByText("Edit Appointment")).toBeInTheDocument(),
    );
  });

  it("shows validation error for missing patient", async () => {
    render(<AppointmentFormModal {...baseProps} />);
    // Wait for ref data to load (refLoading=false)
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(screen.getByText("Patient is required.")).toBeInTheDocument(),
    );
  });

  it("shows validation error for missing location", async () => {
    render(<AppointmentFormModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
    fireEvent.change(screen.getByTestId("patient-picker"), {
      target: { value: "patient1" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(screen.getByText("Location is required.")).toBeInTheDocument(),
    );
  });

  it("shows validation error for missing scheduled date/time", async () => {
    render(<AppointmentFormModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
    // Fill required fields except scheduled_at
    fireEvent.change(screen.getByTestId("patient-picker"), {
      target: { value: "patient1" },
    });
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { name: "location_id", value: "loc1" },
    });
    fireEvent.change(screen.getByTestId("provider-picker"), {
      target: { value: "user1" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(
        screen.getByText("Date and time are required."),
      ).toBeInTheDocument(),
    );
  });

  it("calls appointmentsApi.create on valid new appointment submit", async () => {
    appointmentsApi.create.mockResolvedValueOnce({
      data: { _id: "appt1" },
    });
    render(<AppointmentFormModal {...baseProps} />);
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
    fireEvent.change(screen.getByTestId("patient-picker"), {
      target: { value: "patient1" },
    });
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { name: "location_id", value: "loc1" },
    });
    fireEvent.change(screen.getByTestId("provider-picker"), {
      target: { value: "user1" },
    });
    fireEvent.change(screen.getByLabelText(/date.*time/i), {
      target: { name: "scheduled_at", value: "2024-01-15T09:00" },
    });
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() =>
      expect(appointmentsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ location_id: "loc1" }),
      ),
    );
    await waitFor(() => expect(baseProps.onSaved).toHaveBeenCalled());
  });

  it("shows delete button in edit mode", async () => {
    appointmentsApi.getById.mockResolvedValueOnce({
      data: {
        patient_id: "patient1",
        client_id: "client1",
        location_id: "loc1",
        provider_id: "user1",
        scheduled_at: "2024-01-15T09:00:00.000Z",
        duration_minutes: 30,
        status: "scheduled",
      },
    });
    render(<AppointmentFormModal {...baseProps} appointmentId="appt1" />);
    await waitFor(() =>
      expect(screen.getByText("Edit Appointment")).toBeInTheDocument(),
    );
    // Wait for appt to load
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Delete")).toBeInTheDocument();
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ClientDetailPage from "../pages/admin/clients/ClientDetailPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/clients.js", () => ({
  getById: vi.fn(),
  activate: vi.fn(),
  deactivate: vi.fn(),
  createPortalAccount: vi.fn(),
  revokePortalAccount: vi.fn(),
}));
vi.mock("../api/patients.js", () => ({
  getByClient: vi.fn(),
}));
vi.mock("../api/payments.js", () => ({
  getUnallocated: vi.fn(),
}));
vi.mock("../api/allocations.js", () => ({
  autoAllocateByPayment: vi.fn(),
  autoApplyPayment: vi.fn(),
}));
vi.mock("../api/users.js", () => ({
  adminResetPassword: vi.fn(),
}));

// Bootstrap-dependent modals
vi.mock("../components/payments/RecordPaymentModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/payments/EditPaymentModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/payments/AppliedAllocationsModal.jsx", () => ({
  default: () => null,
}));
vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: () => null,
}));

import * as clientsApi from "../api/clients.js";
import * as patientsApi from "../api/patients.js";
import * as paymentsApi from "../api/payments.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockClient = {
  _id: "c1",
  first_name: "Jane",
  last_name: "Smith",
  email: "jane@example.com",
  phone: "5551234567",
  address_line1: "100 Oak St",
  city: "Austin",
  state: "TX",
  zip_code: "78701",
  is_active: true,
  portal_user_id: null,
  notes: "Regular client",
};

const mockPatients = [
  {
    _id: "p1",
    name: "Max",
    species: "canine",
    breed: "Labrador",
    is_active: true,
    is_deceased: false,
  },
  {
    _id: "p2",
    name: "Luna",
    species: "feline",
    breed: "Siamese",
    is_active: true,
    is_deceased: false,
  },
];

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter initialEntries={["/admin/clients/c1"]}>
      <Routes>
        <Route path="/admin/clients/:id" element={<ClientDetailPage />} />
        <Route path="/admin/patients/:id" element={<div>Patient Detail</div>} />
      </Routes>
    </MemoryRouter>,
  );

const resolvedApis = () => {
  clientsApi.getById.mockResolvedValue({ data: mockClient });
  patientsApi.getByClient.mockResolvedValue({ data: mockPatients });
  paymentsApi.getUnallocated.mockResolvedValue({
    data: { data: [], total: 0 },
  });
};

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("ClientDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a loading spinner initially", () => {
    clientsApi.getById.mockReturnValue(new Promise(() => {}));
    patientsApi.getByClient.mockReturnValue(new Promise(() => {}));
    paymentsApi.getUnallocated.mockResolvedValue({ data: { data: [] } });
    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders client full name as heading", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    expect(
      screen.getByRole("heading", { name: /jane smith/i }),
    ).toBeInTheDocument();
  });

  it("shows client email", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    expect(screen.getAllByText("jane@example.com").length).toBeGreaterThan(0);
  });

  it("shows formatted phone number", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    // Phone appears in both the header card and the Overview tab
    expect(screen.getAllByText("(555) 123-4567").length).toBeGreaterThan(0);
  });

  it("shows an error alert when load fails", async () => {
    clientsApi.getById.mockRejectedValue(new Error("Not found"));
    patientsApi.getByClient.mockRejectedValue(new Error("Not found"));
    paymentsApi.getUnallocated.mockResolvedValue({ data: { data: [] } });
    setup();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText(/failed to load client/i)).toBeInTheDocument();
  });

  it("renders Overview, Patients, and Payments tabs", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(screen.getByRole("tab", { name: /overview/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /patients/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /payments/i })).toBeInTheDocument();
  });

  it("shows linked patients in the Patients tab", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    await userEvent.click(screen.getByRole("tab", { name: /patients/i }));

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /max/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /luna/i })).toBeInTheDocument();
  });

  it("shows empty state in Patients tab when no patients", async () => {
    clientsApi.getById.mockResolvedValue({ data: mockClient });
    patientsApi.getByClient.mockResolvedValue({ data: [] });
    paymentsApi.getUnallocated.mockResolvedValue({ data: { data: [] } });
    setup();
    await waitForLoad();

    await userEvent.click(screen.getByRole("tab", { name: /patients/i }));

    expect(
      screen.getByText(/no patients linked to this client/i),
    ).toBeInTheDocument();
  });

  it("shows an Edit button", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    expect(screen.getByRole("link", { name: /edit/i })).toBeInTheDocument();
  });

  it("shows notes in the Overview tab", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    expect(screen.getByText("Regular client")).toBeInTheDocument();
  });

  it("shows Create Portal Account button when client has no portal account", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    // Button appears in both the header action area and the Overview tab
    expect(
      screen.getAllByRole("button", { name: /create portal account/i }).length,
    ).toBeGreaterThan(0);
  });

  it("shows Reset Password button when client has a portal account", async () => {
    clientsApi.getById.mockResolvedValue({
      data: { ...mockClient, portal_user_id: "u1" },
    });
    patientsApi.getByClient.mockResolvedValue({ data: [] });
    paymentsApi.getUnallocated.mockResolvedValue({ data: { data: [] } });
    setup();
    await waitForLoad();
    expect(
      screen.getByRole("button", { name: /reset password/i }),
    ).toBeInTheDocument();
  });
});

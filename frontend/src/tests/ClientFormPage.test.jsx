import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ClientFormPage from "../pages/admin/clients/ClientFormPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/clients.js", () => ({
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

import * as clientsApi from "../api/clients.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockClient = {
  _id: "c1",
  first_name: "Jane",
  last_name: "Smith",
  email: "jane@example.com",
  phone: "5551234567",
  address_line1: "100 Oak St",
  address_line2: "",
  city: "Austin",
  state: "TX",
  zip_code: "78701",
  notes: "",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const setupNew = () =>
  render(
    <MemoryRouter initialEntries={["/admin/clients/new"]}>
      <Routes>
        <Route path="/admin/clients/new" element={<ClientFormPage />} />
        <Route path="/admin/clients/:id" element={<div>Client Detail</div>} />
      </Routes>
    </MemoryRouter>,
  );

const setupEdit = () =>
  render(
    <MemoryRouter initialEntries={["/admin/clients/c1/edit"]}>
      <Routes>
        <Route path="/admin/clients/:id/edit" element={<ClientFormPage />} />
        <Route path="/admin/clients/:id" element={<div>Client Detail</div>} />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("ClientFormPage — new client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders Add Client heading", () => {
    setupNew();
    expect(
      screen.getByRole("heading", { name: /add client/i }),
    ).toBeInTheDocument();
  });

  it("shows a Back link", () => {
    setupNew();
    expect(screen.getByRole("link", { name: /back/i })).toBeInTheDocument();
  });

  it("renders required Contact Information fields", () => {
    setupNew();
    expect(screen.getByLabelText(/first name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/last name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
  });

  it("shows validation errors when submitting blank form", async () => {
    setupNew();
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(screen.getByText(/first name is required/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/last name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/email is required/i)).toBeInTheDocument();
  });

  it("calls create API and navigates on success", async () => {
    clientsApi.create.mockResolvedValue({
      data: { _id: "c2", first_name: "Bob", last_name: "Jones" },
    });
    setupNew();

    await userEvent.type(screen.getByLabelText(/first name/i), "Bob");
    await userEvent.type(screen.getByLabelText(/last name/i), "Jones");
    await userEvent.type(screen.getByLabelText(/email/i), "bob@example.com");
    // PhoneInput renders a plain input; type 10 digits
    const phoneInput = screen.getByRole("textbox", { name: /phone/i });
    await userEvent.type(phoneInput, "(555) 987-6543");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(clientsApi.create).toHaveBeenCalled();
    });
    expect(screen.getByText("Client Detail")).toBeInTheDocument();
  });

  it("shows an error alert when API call fails", async () => {
    clientsApi.create.mockRejectedValue({
      response: { data: { message: "Email already in use." } },
    });
    setupNew();

    await userEvent.type(screen.getByLabelText(/first name/i), "Bob");
    await userEvent.type(screen.getByLabelText(/last name/i), "Jones");
    await userEvent.type(screen.getByLabelText(/email/i), "bob@example.com");
    const phoneInput = screen.getByRole("textbox", { name: /phone/i });
    await userEvent.type(phoneInput, "(555) 987-6543");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText(/email already in use/i)).toBeInTheDocument();
  });
});

describe("ClientFormPage — edit client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a loading spinner while fetching", () => {
    clientsApi.getById.mockReturnValue(new Promise(() => {}));
    setupEdit();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders Edit Client heading after load", async () => {
    clientsApi.getById.mockResolvedValue({ data: mockClient });
    setupEdit();
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("heading", { name: /edit client/i }),
    ).toBeInTheDocument();
  });

  it("pre-fills form fields with existing data", async () => {
    clientsApi.getById.mockResolvedValue({ data: mockClient });
    setupEdit();
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );

    expect(screen.getByDisplayValue("Jane")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Smith")).toBeInTheDocument();
    expect(screen.getByDisplayValue("jane@example.com")).toBeInTheDocument();
  });

  it("calls update API on submit", async () => {
    clientsApi.getById.mockResolvedValue({ data: mockClient });
    clientsApi.update.mockResolvedValue({
      data: { ...mockClient, first_name: "Janet" },
    });
    setupEdit();
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );

    await userEvent.clear(screen.getByDisplayValue("Jane"));
    await userEvent.type(screen.getByLabelText(/first name/i), "Janet");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(clientsApi.update).toHaveBeenCalled());
  });

  it("shows an error alert when load fails", async () => {
    clientsApi.getById.mockRejectedValue(new Error("Not found"));
    setupEdit();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText(/failed to load client/i)).toBeInTheDocument();
  });
});

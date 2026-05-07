import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import ClientOnlyPicker from "../components/common/ClientOnlyPicker.jsx";
import UserPicker from "../components/common/UserPicker.jsx";
import ProviderPicker from "../components/common/ProviderPicker.jsx";

// ─── ClientOnlyPicker ─────────────────────────────────────────────────────────

const mockClients = [
  { _id: "c1", first_name: "Alice", last_name: "Smith", email: "alice@test.com", is_active: true },
  { _id: "c2", first_name: "Bob", last_name: "Jones", email: "bob@test.com", is_active: true },
  { _id: "c3", first_name: "Carol", last_name: "White", email: "carol@test.com", is_active: false },
];

describe("ClientOnlyPicker", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.runAllTimers();
    vi.useRealTimers();
  });

  it("renders search input with default label", () => {
    render(
      <ClientOnlyPicker clients={mockClients} clientId="" onChange={vi.fn()} />,
    );
    expect(screen.getByText("Client")).toBeInTheDocument();
  });

  it("renders with a custom label", () => {
    render(
      <ClientOnlyPicker clients={mockClients} clientId="" onChange={vi.fn()} label="Guarantor" />,
    );
    expect(screen.getByText("Guarantor")).toBeInTheDocument();
  });

  it("shows client results when user types a matching query", async () => {
    render(
      <ClientOnlyPicker clients={mockClients} clientId="" onChange={vi.fn()} />,
    );
    const user = userEvent.setup();
    const input = screen.getByRole("textbox");
    await user.click(input);
    await user.type(input, "Alice");
    await waitFor(() => {
      expect(screen.getByText(/alice smith/i)).toBeInTheDocument();
    });
  });

  it("calls onChange with client id when a client is selected", async () => {
    const onChange = vi.fn();
    render(
      <ClientOnlyPicker clients={mockClients} clientId="" onChange={onChange} />,
    );
    const user = userEvent.setup();
    const input = screen.getByRole("textbox");
    await user.click(input);
    await user.type(input, "Alice");
    await waitFor(() => screen.getByText(/alice smith/i));
    await user.click(screen.getByText(/alice smith/i));
    expect(onChange).toHaveBeenCalledWith("c1");
  });

  it("does not show inactive clients in results", async () => {
    render(
      <ClientOnlyPicker clients={mockClients} clientId="" onChange={vi.fn()} />,
    );
    const user = userEvent.setup();
    const input = screen.getByRole("textbox");
    await user.click(input);
    await user.type(input, "Carol");
    await waitFor(() => {
      expect(screen.queryByText(/carol white/i)).not.toBeInTheDocument();
    });
  });

  it("shows validation error when errors.client_id is provided", () => {
    render(
      <ClientOnlyPicker
        clients={mockClients}
        clientId=""
        onChange={vi.fn()}
        errors={{ client_id: "Client is required" }}
      />,
    );
    // The error may be rendered in multiple places (feedback + summary)
    expect(screen.getAllByText("Client is required").length).toBeGreaterThan(0);
  });
});

// ─── UserPicker ───────────────────────────────────────────────────────────────

const mockUsers = [
  { _id: "u1", email: "vet@clinic.com", app_role: "staff", is_active: true },
  { _id: "u2", email: "admin@clinic.com", app_role: "admin", is_active: true },
  { _id: "u3", email: "inactive@clinic.com", app_role: "staff", is_active: false },
];

const mockPersons = [
  { user_id: "u1", first_name: "Dr.", last_name: "Smith", display_name: "Dr. Smith", staff_role: "veterinarian" },
  { user_id: "u2", first_name: "Jane", last_name: "Admin", display_name: "Jane Admin", staff_role: null },
];

describe("UserPicker", () => {
  it("renders with default label", () => {
    render(
      <UserPicker value="" onChange={vi.fn()} users={mockUsers} persons={mockPersons} />,
    );
    expect(screen.getByText("User")).toBeInTheDocument();
  });

  it("renders search input", () => {
    render(
      <UserPicker value="" onChange={vi.fn()} users={mockUsers} persons={mockPersons} />,
    );
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });

  it("shows user options when user types", async () => {
    render(
      <UserPicker value="" onChange={vi.fn()} users={mockUsers} persons={mockPersons} />,
    );
    const user = userEvent.setup();
    const input = screen.getByRole("textbox");
    await user.click(input);
    await user.type(input, "Dr");
    await waitFor(() => {
      expect(screen.getByText("Dr. Smith")).toBeInTheDocument();
    });
  });

  it("calls onChange when a user is selected", async () => {
    const onChange = vi.fn();
    render(
      <UserPicker value="" onChange={onChange} users={mockUsers} persons={mockPersons} />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "Dr");
    await waitFor(() => screen.getByText("Dr. Smith"));
    await user.click(screen.getByText("Dr. Smith"));
    expect(onChange).toHaveBeenCalledWith("u1");
  });
});

// ─── ProviderPicker ───────────────────────────────────────────────────────────

const mockProviderPersons = [
  {
    user_id: "u1",
    first_name: "Dr.",
    last_name: "Smith",
    display_name: "Dr. Smith",
    staff_role: "veterinarian",
  },
];

describe("ProviderPicker", () => {
  it("renders label", () => {
    render(
      <ProviderPicker
        value=""
        onChange={vi.fn()}
        users={mockUsers}
        persons={mockProviderPersons}
      />,
    );
    expect(screen.getByText(/provider/i)).toBeInTheDocument();
  });

  it("renders search input", () => {
    render(
      <ProviderPicker
        value=""
        onChange={vi.fn()}
        users={mockUsers}
        persons={mockProviderPersons}
      />,
    );
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });

  it("shows provider in dropdown when user types matching name", async () => {
    const user = userEvent.setup();
    render(
      <ProviderPicker
        value=""
        onChange={vi.fn()}
        users={mockUsers}
        persons={mockProviderPersons}
      />,
    );
    const input = screen.getByRole("textbox");
    await user.click(input);
    await user.type(input, "Dr");
    await waitFor(() => {
      expect(screen.getByText("Dr. Smith")).toBeInTheDocument();
    });
  });

  it("calls onChange when a provider is selected", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ProviderPicker
        value=""
        onChange={onChange}
        users={mockUsers}
        persons={mockProviderPersons}
      />,
    );
    const input = screen.getByRole("textbox");
    await user.click(input);
    await user.type(input, "Dr");
    await waitFor(() => screen.getByText("Dr. Smith"));
    await user.click(screen.getByText("Dr. Smith"));
    expect(onChange).toHaveBeenCalledWith("u1");
  });
});

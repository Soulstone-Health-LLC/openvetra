import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import UsersPage from "../pages/admin/users/UsersPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/users.js", () => ({
  getAll: vi.fn(),
  activate: vi.fn(),
  deactivate: vi.fn(),
  adminResetPassword: vi.fn(),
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

import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockUsers = [
  {
    _id: "u1",
    email: "admin@example.com",
    app_role: "admin",
    is_active: true,
    password_changed_at: null,
  },
  {
    _id: "u2",
    email: "vet@example.com",
    app_role: "staff",
    is_active: true,
    password_changed_at: null,
  },
  {
    _id: "u3",
    email: "old@example.com",
    app_role: "staff",
    is_active: false,
    password_changed_at: null,
  },
];

const mockPersons = [
  { _id: "p1", user_id: "u1", display_name: "Alice Admin", staff_role: null },
  {
    _id: "p2",
    user_id: "u2",
    display_name: "Dr. Vet",
    staff_role: "veterinarian",
  },
];

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <UsersPage />
    </MemoryRouter>,
  );

const resolvedApis = () => {
  usersApi.getAll.mockResolvedValue({ data: mockUsers });
  personsApi.getAll.mockResolvedValue({ data: mockPersons });
};

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("UsersPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the page heading", () => {
    resolvedApis();
    setup();
    expect(screen.getByRole("heading", { name: /users/i })).toBeInTheDocument();
  });

  it("shows a loading indicator initially", () => {
    usersApi.getAll.mockReturnValue(new Promise(() => {}));
    personsApi.getAll.mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders active user names as links after load", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(
      screen.getByRole("link", { name: /alice admin/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /dr. vet/i })).toBeInTheDocument();
  });

  it("shows user email in the table", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(screen.getByText("admin@example.com")).toBeInTheDocument();
    expect(screen.getByText("vet@example.com")).toBeInTheDocument();
  });

  it("shows app role labels", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    // "Admin" appears in the dropdown option AND the table cell
    expect(screen.getAllByText("Admin").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Staff").length).toBeGreaterThan(0);
  });

  it("shows staff role for users with person profile", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(screen.getByText("Veterinarian")).toBeInTheDocument();
  });

  it("filters inactive users by default (active only)", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    // old@example.com is inactive — should not appear with default "active" filter
    expect(screen.queryByText("old@example.com")).not.toBeInTheDocument();
  });

  it("shows inactive users when filter changed to inactive", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /status/i }),
      "inactive",
    );

    await waitFor(() => {
      // old@example.com appears as both the row's name link text and the email column
      expect(screen.getAllByText("old@example.com").length).toBeGreaterThan(0);
    });
  });

  it("filters by role", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /role/i }),
      "admin",
    );

    expect(screen.getByText("admin@example.com")).toBeInTheDocument();
    expect(screen.queryByText("vet@example.com")).not.toBeInTheDocument();
  });

  it("filters by search text", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    await userEvent.type(screen.getByRole("searchbox"), "alice");

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: /alice admin/i }),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("link", { name: /dr. vet/i }),
    ).not.toBeInTheDocument();
  });

  it("shows empty state when no users match filters", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    await userEvent.type(screen.getByRole("searchbox"), "zzznomatch");

    await waitFor(() => {
      expect(screen.getByText(/no users found/i)).toBeInTheDocument();
    });
  });

  it("shows an error alert when API call fails", async () => {
    usersApi.getAll.mockRejectedValue(new Error("Network error"));
    personsApi.getAll.mockResolvedValue({ data: [] });
    setup();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByText(/failed to load users/i)).toBeInTheDocument();
  });

  it("renders an Add User link", async () => {
    resolvedApis();
    setup();
    await waitForLoad();
    expect(screen.getByRole("link", { name: /add user/i })).toBeInTheDocument();
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import UserFormPage from "../pages/admin/users/UserFormPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/users.js", () => ({
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  adminResetPassword: vi.fn(),
}));
vi.mock("../api/persons.js", () => ({
  getByUser: vi.fn(),
  createForUser: vi.fn(),
  update: vi.fn(),
}));

import * as usersApi from "../api/users.js";
import * as personsApi from "../api/persons.js";

// ─── helpers ──────────────────────────────────────────────────────────────────

const renderNew = () =>
  render(
    <MemoryRouter initialEntries={["/admin/users/new"]}>
      <Routes>
        <Route path="/admin/users/new" element={<UserFormPage />} />
        <Route path="/admin/users" element={<div>Users List</div>} />
      </Routes>
    </MemoryRouter>,
  );

const renderEdit = (id = "u1") =>
  render(
    <MemoryRouter initialEntries={[`/admin/users/${id}`]}>
      <Routes>
        <Route path="/admin/users/:id" element={<UserFormPage />} />
        <Route path="/admin/users" element={<div>Users List</div>} />
      </Routes>
    </MemoryRouter>,
  );

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("UserFormPage — new mode", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders Add User heading", () => {
    renderNew();
    expect(
      screen.getByRole("heading", { name: /add user/i }),
    ).toBeInTheDocument();
  });

  it("shows email, role, password, and confirm password fields", () => {
    renderNew();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^role/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
  });

  it("shows validation errors when submitting empty form", async () => {
    renderNew();
    await userEvent.click(
      screen.getByRole("button", { name: /create user|save/i }),
    );
    await waitFor(() => {
      expect(screen.getByText("Email is required.")).toBeInTheDocument();
    });
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(screen.getByText("First name is required.")).toBeInTheDocument();
    expect(screen.getByText("Last name is required.")).toBeInTheDocument();
  });

  it("navigates to /admin/users on successful creation", async () => {
    usersApi.create.mockResolvedValue({ data: { _id: "u99" } });
    personsApi.createForUser.mockResolvedValue({ data: {} });

    renderNew();
    await userEvent.type(screen.getByLabelText(/email/i), "new@example.com");
    await userEvent.type(screen.getByLabelText(/^password/i), "secret123");
    await userEvent.type(
      screen.getByLabelText(/confirm password/i),
      "secret123",
    );
    await userEvent.type(screen.getByLabelText(/first name/i), "Alice");
    await userEvent.type(screen.getByLabelText(/last name/i), "Smith");

    await userEvent.click(
      screen.getByRole("button", { name: /create user|save/i }),
    );

    await waitFor(() => {
      expect(screen.getByText("Users List")).toBeInTheDocument();
    });
  });

  it("shows an API error message on creation failure", async () => {
    usersApi.create.mockRejectedValue({
      response: { data: { message: "Email already in use." } },
    });

    renderNew();
    await userEvent.type(screen.getByLabelText(/email/i), "dup@example.com");
    await userEvent.type(screen.getByLabelText(/^password/i), "secret123");
    await userEvent.type(
      screen.getByLabelText(/confirm password/i),
      "secret123",
    );
    await userEvent.type(screen.getByLabelText(/first name/i), "Alice");
    await userEvent.type(screen.getByLabelText(/last name/i), "Smith");

    await userEvent.click(
      screen.getByRole("button", { name: /create user|save/i }),
    );

    await waitFor(() => {
      expect(screen.getByText("Email already in use.")).toBeInTheDocument();
    });
  });
});

describe("UserFormPage — edit mode", () => {
  const mockUser = {
    _id: "u1",
    email: "alice@example.com",
    app_role: "staff",
  };
  const mockPerson = {
    _id: "pe1",
    user_id: "u1",
    first_name: "Alice",
    last_name: "Jones",
    suffix: "",
    staff_role: "veterinarian",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    usersApi.getById.mockResolvedValue({ data: mockUser });
    personsApi.getByUser.mockResolvedValue({ data: mockPerson });
  });

  it("shows a loading spinner before data loads", () => {
    usersApi.getById.mockReturnValue(new Promise(() => {}));
    personsApi.getByUser.mockReturnValue(new Promise(() => {}));
    renderEdit();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders Edit User heading after load", async () => {
    renderEdit();
    await waitForLoad();
    expect(
      screen.getByRole("heading", { name: /edit user/i }),
    ).toBeInTheDocument();
  });

  it("pre-fills email field", async () => {
    renderEdit();
    await waitForLoad();
    expect(screen.getByLabelText(/email/i)).toHaveValue("alice@example.com");
  });

  it("pre-fills person fields", async () => {
    renderEdit();
    await waitForLoad();
    expect(screen.getByLabelText(/first name/i)).toHaveValue("Alice");
    expect(screen.getByLabelText(/last name/i)).toHaveValue("Jones");
  });

  it("navigates to /admin/users on successful save", async () => {
    usersApi.update.mockResolvedValue({ data: {} });
    personsApi.update.mockResolvedValue({ data: {} });

    renderEdit();
    await waitForLoad();

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(screen.getByText("Users List")).toBeInTheDocument();
    });
  });
});

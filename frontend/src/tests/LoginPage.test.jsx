import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import LoginPage from "../pages/auth/LoginPage.jsx";

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockNavigate = vi.fn();
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => mockNavigate };
});

const mockLogin = vi.fn();
vi.mock("../hooks/useAuth.js", () => ({
  useAuth: () => ({ login: mockLogin }),
}));

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the log in heading", () => {
    setup();
    expect(
      screen.getByRole("heading", { name: /log in/i }),
    ).toBeInTheDocument();
  });

  it("renders email and password inputs", () => {
    setup();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
  });

  it("renders the submit button", () => {
    setup();
    expect(screen.getByRole("button", { name: /log in/i })).toBeInTheDocument();
  });

  it("navigates to /admin/dashboard for staff users on success", async () => {
    mockLogin.mockResolvedValue({ _id: "u1", app_role: "admin" });
    setup();

    await userEvent.type(
      screen.getByLabelText(/email address/i),
      "admin@example.com",
    );
    await userEvent.type(screen.getByLabelText(/password/i), "Password123!");
    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/admin/dashboard", {
        replace: true,
      });
    });
  });

  it("navigates to /portal for pet_owner users on success", async () => {
    mockLogin.mockResolvedValue({ _id: "u2", app_role: "pet_owner" });
    setup();

    await userEvent.type(
      screen.getByLabelText(/email address/i),
      "owner@example.com",
    );
    await userEvent.type(screen.getByLabelText(/password/i), "Password123!");
    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/portal", { replace: true });
    });
  });

  it("shows error message on login failure", async () => {
    mockLogin.mockRejectedValue({
      response: { data: { message: "Invalid email or password." } },
    });
    setup();

    await userEvent.type(
      screen.getByLabelText(/email address/i),
      "bad@example.com",
    );
    await userEvent.type(screen.getByLabelText(/password/i), "wrongpass");
    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText(/invalid email or password/i)).toBeInTheDocument();
  });

  it("shows a fallback error message when no server message is available", async () => {
    mockLogin.mockRejectedValue(new Error("Network error"));
    setup();

    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText(/login failed/i)).toBeInTheDocument();
  });

  it("disables the submit button while submitting", async () => {
    // Never resolves — simulates a slow request
    mockLogin.mockReturnValue(new Promise(() => {}));
    setup();

    await userEvent.type(
      screen.getByLabelText(/email address/i),
      "admin@example.com",
    );
    await userEvent.type(screen.getByLabelText(/password/i), "Password123!");
    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /logging in/i }),
      ).toBeDisabled();
    });
  });
});

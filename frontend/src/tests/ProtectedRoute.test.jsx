import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "../components/ProtectedRoute.jsx";

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock("../hooks/useAuth.js", () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from "../hooks/useAuth.js";

// ─── helpers ──────────────────────────────────────────────────────────────────

const Protected = () => <div>Protected Content</div>;
const LoginPage = () => <div>Login Page</div>;
const Dashboard = () => <div>Admin Dashboard</div>;
const Portal = () => <div>Portal</div>;

const setup = ({ initialPath = "/protected", roles } = {}) =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/admin/dashboard" element={<Dashboard />} />
        <Route path="/portal" element={<Portal />} />
        <Route
          path="/protected"
          element={
            <ProtectedRoute roles={roles}>
              <Protected />
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("ProtectedRoute", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a loading spinner while auth is being determined", () => {
    useAuth.mockReturnValue({ user: null, loading: true });
    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("redirects to /login when user is not authenticated", () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    setup();
    expect(screen.getByText("Login Page")).toBeInTheDocument();
    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });

  it("renders children when user is authenticated and no roles are required", () => {
    useAuth.mockReturnValue({
      user: { _id: "u1", app_role: "admin" },
      loading: false,
    });
    setup();
    expect(screen.getByText("Protected Content")).toBeInTheDocument();
  });

  it("renders children when user role matches required roles", () => {
    useAuth.mockReturnValue({
      user: { _id: "u1", app_role: "admin" },
      loading: false,
    });
    setup({ roles: ["admin", "vet"] });
    expect(screen.getByText("Protected Content")).toBeInTheDocument();
  });

  it("redirects a non-pet_owner to /admin/dashboard when role does not match", () => {
    useAuth.mockReturnValue({
      user: { _id: "u1", app_role: "receptionist" },
      loading: false,
    });
    setup({ roles: ["admin"] });
    expect(screen.getByText("Admin Dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });

  it("redirects a pet_owner to /portal when role does not match", () => {
    useAuth.mockReturnValue({
      user: { _id: "u2", app_role: "pet_owner" },
      loading: false,
    });
    setup({ roles: ["admin", "vet"] });
    expect(screen.getByText("Portal")).toBeInTheDocument();
    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });
});

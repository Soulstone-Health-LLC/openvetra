/**
 * App routing tests.
 *
 * Rather than rendering the full App (which imports dozens of heavy pages),
 * we test the ProtectedRoute guard in isolation so we can assert that:
 *   - unauthenticated users are redirected to /login
 *   - authenticated users with the right role can see protected content
 *   - loading state shows a spinner
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "../components/ProtectedRoute.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../hooks/useAuth.js", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../components/common/LoadingSpinner.jsx", () => ({
  default: () => <div data-testid="spinner">Loading…</div>,
}));

import { useAuth } from "../hooks/useAuth.js";

const STAFF_ROLES = ["admin", "staff"];

const WrappedRoute = ({ children, roles }) => (
  <MemoryRouter initialEntries={["/admin/dashboard"]}>
    <Routes>
      <Route path="/login" element={<div>Login Page</div>} />
      <Route path="/portal" element={<div>Portal Page</div>} />
      <Route
        path="/admin/dashboard"
        element={<ProtectedRoute roles={roles}>{children}</ProtectedRoute>}
      />
      <Route path="/admin/dashboard" element={<div>Dashboard</div>} />
    </Routes>
  </MemoryRouter>
);

describe("ProtectedRoute", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows loading spinner while auth is loading", () => {
    useAuth.mockReturnValue({ user: null, loading: true });
    render(<WrappedRoute roles={STAFF_ROLES}><div>Dashboard</div></WrappedRoute>);
    expect(screen.getByTestId("spinner")).toBeInTheDocument();
  });

  it("redirects unauthenticated user to /login", () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    render(<WrappedRoute roles={STAFF_ROLES}><div>Dashboard</div></WrappedRoute>);
    expect(screen.getByText("Login Page")).toBeInTheDocument();
  });

  it("renders protected content for authenticated admin user", () => {
    useAuth.mockReturnValue({
      user: { _id: "u1", app_role: "admin" },
      loading: false,
    });
    render(<WrappedRoute roles={STAFF_ROLES}><div>Dashboard</div></WrappedRoute>);
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
  });

  it("redirects pet_owner to /portal when accessing admin routes", () => {
    useAuth.mockReturnValue({
      user: { _id: "u2", app_role: "pet_owner" },
      loading: false,
    });
    render(<WrappedRoute roles={STAFF_ROLES}><div>Dashboard</div></WrappedRoute>);
    expect(screen.getByText("Portal Page")).toBeInTheDocument();
  });

  it("renders content when no roles restriction is set", () => {
    useAuth.mockReturnValue({
      user: { _id: "u3", app_role: "admin" },
      loading: false,
    });
    render(<WrappedRoute roles={undefined}><div>Any Page</div></WrappedRoute>);
    expect(screen.getByText("Any Page")).toBeInTheDocument();
  });
});

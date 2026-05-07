import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AuthLayout from "../components/layout/AuthLayout.jsx";
import PortalLayout from "../components/layout/PortalLayout.jsx";
import AdminLayout from "../components/layout/AdminLayout.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../hooks/useAuth.js", () => ({
  useAuth: () => ({
    user: { _id: "u1", app_role: "admin" },
    logout: vi.fn(),
  }),
}));

vi.mock("../api/persons.js", () => ({
  getAll: vi.fn().mockResolvedValue({ data: [] }),
  getOwnProfile: vi.fn().mockResolvedValue({ data: {} }),
}));

// ─── AuthLayout ───────────────────────────────────────────────────────────────

describe("AuthLayout", () => {
  it("renders outlet content", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<div>Login Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Login Content")).toBeInTheDocument();
  });
});

// ─── PortalLayout ─────────────────────────────────────────────────────────────

describe("PortalLayout", () => {
  it("renders the OpenVetra navbar brand image", () => {
    render(
      <MemoryRouter initialEntries={["/portal/pets"]}>
        <Routes>
          <Route element={<PortalLayout />}>
            <Route path="/portal/pets" element={<div>My Pets</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByAltText("OpenVetra")).toBeInTheDocument();
  });

  it("renders My Pets nav link", () => {
    render(
      <MemoryRouter initialEntries={["/portal/pets"]}>
        <Routes>
          <Route element={<PortalLayout />}>
            <Route path="/portal/pets" element={<div>Pets Page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: /my pets/i })).toBeInTheDocument();
  });

  it("renders outlet content", () => {
    render(
      <MemoryRouter initialEntries={["/portal/pets"]}>
        <Routes>
          <Route element={<PortalLayout />}>
            <Route path="/portal/pets" element={<div>Portal Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Portal Content")).toBeInTheDocument();
  });
});

// ─── AdminLayout ──────────────────────────────────────────────────────────────

describe("AdminLayout", () => {
  it("renders outlet content", () => {
    render(
      <MemoryRouter initialEntries={["/admin/dashboard"]}>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route
              path="/admin/dashboard"
              element={<div>Dashboard Content</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Dashboard Content")).toBeInTheDocument();
  });

  it("renders sidebar navigation links", () => {
    render(
      <MemoryRouter initialEntries={["/admin/dashboard"]}>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route path="/admin/dashboard" element={<div>Dash</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    // Multiple "Patients" links may exist (sidebar + potential active indicator)
    const patientLinks = screen.getAllByRole("link", { name: /patients/i });
    expect(patientLinks.length).toBeGreaterThan(0);
    const apptLinks = screen.getAllByRole("link", { name: /appointments/i });
    expect(apptLinks.length).toBeGreaterThan(0);
  });

  it("renders admin-only links for admin user", () => {
    render(
      <MemoryRouter initialEntries={["/admin/dashboard"]}>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route path="/admin/dashboard" element={<div>Dash</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    const userLinks = screen.getAllByRole("link", { name: /users/i });
    expect(userLinks.length).toBeGreaterThan(0);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import ProfilePage from "../pages/admin/ProfilePage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../hooks/useAuth.js", () => ({
  useAuth: vi.fn(),
}));
vi.mock("../api/persons.js", () => ({
  getOwnProfile: vi.fn(),
  updateOwnProfile: vi.fn(),
  create: vi.fn(),
  uploadAvatar: vi.fn(),
  removeAvatar: vi.fn(),
}));
vi.mock("../api/auth.js", () => ({
  updatePassword: vi.fn(),
}));

import { useAuth } from "../hooks/useAuth.js";
import * as personsApi from "../api/persons.js";
import * as authApi from "../api/auth.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockUser = {
  _id: "u1",
  email: "alice@example.com",
  app_role: "staff",
  staff_role: "veterinarian",
};
const mockPerson = {
  _id: "pe1",
  user_id: "u1",
  first_name: "Alice",
  last_name: "Jones",
  suffix: "DVM",
  avatar_url: null,
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <ProfilePage />
    </MemoryRouter>,
  );

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("ProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: mockUser });
  });

  it("shows a loading spinner initially", () => {
    personsApi.getOwnProfile.mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders My Profile heading after load", async () => {
    personsApi.getOwnProfile.mockResolvedValue({ data: mockPerson });
    setup();
    await waitForLoad();
    expect(
      screen.getByRole("heading", { name: /my profile/i }),
    ).toBeInTheDocument();
  });

  it("pre-fills person form fields", async () => {
    personsApi.getOwnProfile.mockResolvedValue({ data: mockPerson });
    setup();
    await waitForLoad();

    expect(screen.getByDisplayValue("Alice")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Jones")).toBeInTheDocument();
  });

  it("handles 404 gracefully — renders form without error", async () => {
    personsApi.getOwnProfile.mockRejectedValue({ response: { status: 404 } });
    setup();
    await waitForLoad();
    // No error alert visible
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    // Form still visible
    expect(
      screen.getByRole("heading", { name: /my profile/i }),
    ).toBeInTheDocument();
  });

  it("shows profile name validation errors on empty submit", async () => {
    personsApi.getOwnProfile.mockResolvedValue({
      data: { ...mockPerson, first_name: "", last_name: "" },
    });
    setup();
    await waitForLoad();

    // Find the Save Profile button specifically
    const saveButtons = screen.getAllByRole("button", {
      name: /save profile/i,
    });
    await userEvent.click(saveButtons[0]);

    await waitFor(() => {
      expect(screen.getByText("First name is required.")).toBeInTheDocument();
    });
    expect(screen.getByText("Last name is required.")).toBeInTheDocument();
  });

  it("saves profile successfully", async () => {
    personsApi.getOwnProfile.mockResolvedValue({ data: mockPerson });
    personsApi.updateOwnProfile.mockResolvedValue({ data: mockPerson });
    setup();
    await waitForLoad();

    const saveButtons = screen.getAllByRole("button", {
      name: /save profile/i,
    });
    await userEvent.click(saveButtons[0]);

    await waitFor(() => {
      expect(personsApi.updateOwnProfile).toHaveBeenCalled();
    });
  });

  it("shows password validation errors on empty password submit", async () => {
    personsApi.getOwnProfile.mockResolvedValue({ data: mockPerson });
    setup();
    await waitForLoad();

    const changePwButton = screen.getByRole("button", {
      name: /change password/i,
    });
    await userEvent.click(changePwButton);

    await waitFor(() => {
      expect(
        screen.getByText("Current password is required."),
      ).toBeInTheDocument();
    });
  });

  it("renders account info section with email", async () => {
    personsApi.getOwnProfile.mockResolvedValue({ data: mockPerson });
    setup();
    await waitForLoad();

    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
  });
});

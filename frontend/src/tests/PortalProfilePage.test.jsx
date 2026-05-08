import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import PortalProfilePage from "../pages/portal/PortalProfilePage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../hooks/useAuth.js", () => ({
  useAuth: vi.fn(),
}));
vi.mock("../api/portal.js", () => ({
  getClientProfile: vi.fn(),
  updateClientProfile: vi.fn(),
}));
vi.mock("../api/auth.js", () => ({
  updatePassword: vi.fn(),
}));

import { useAuth } from "../hooks/useAuth.js";
import * as portalApi from "../api/portal.js";
import * as authApi from "../api/auth.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockUser = {
  _id: "u1",
  email: "petowner@example.com",
  app_role: "pet owner",
};

const mockClient = {
  _id: "c1",
  first_name: "Jane",
  last_name: "Doe",
  email: "petowner@example.com",
  phone: "5550001234",
  address_line1: "123 Main St",
  address_line2: "",
  city: "Austin",
  state: "TX",
  zip_code: "78701",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <PortalProfilePage />
    </MemoryRouter>,
  );

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("PortalProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: mockUser });
  });

  it("shows a loading spinner while fetching profile", () => {
    portalApi.getClientProfile.mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders My Profile heading after load", async () => {
    portalApi.getClientProfile.mockResolvedValue({ data: mockClient });
    setup();
    await waitForLoad();
    expect(
      screen.getByRole("heading", { name: /my profile/i }),
    ).toBeInTheDocument();
  });

  it("pre-fills contact form fields with loaded data", async () => {
    portalApi.getClientProfile.mockResolvedValue({ data: mockClient });
    setup();
    await waitForLoad();
    expect(screen.getByDisplayValue("Jane")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Doe")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Austin")).toBeInTheDocument();
    expect(screen.getByDisplayValue("78701")).toBeInTheDocument();
  });

  it("displays email as plain text with a hint, not an input", async () => {
    portalApi.getClientProfile.mockResolvedValue({ data: mockClient });
    setup();
    await waitForLoad();
    // Email should appear as text, not as an input
    expect(screen.getByText("petowner@example.com")).toBeInTheDocument();
    expect(
      screen.queryByDisplayValue("petowner@example.com"),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/to change your email/i)).toBeInTheDocument();
  });

  it("renders empty form when profile load fails", async () => {
    portalApi.getClientProfile.mockRejectedValue(new Error("Network error"));
    setup();
    await waitForLoad();
    expect(
      screen.getByRole("heading", { name: /my profile/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows contact form validation errors on empty submit", async () => {
    portalApi.getClientProfile.mockResolvedValue({
      data: { ...mockClient, first_name: "", last_name: "", phone: "" },
    });
    setup();
    await waitForLoad();

    const saveBtn = screen.getByRole("button", { name: /save changes/i });
    await userEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByText("First name is required.")).toBeInTheDocument();
    });
    expect(screen.getByText("Last name is required.")).toBeInTheDocument();
    expect(screen.getByText("Phone number is required.")).toBeInTheDocument();
    expect(portalApi.updateClientProfile).not.toHaveBeenCalled();
  });

  it("saves contact info successfully", async () => {
    portalApi.getClientProfile.mockResolvedValue({ data: mockClient });
    portalApi.updateClientProfile.mockResolvedValue({ data: mockClient });
    setup();
    await waitForLoad();

    const saveBtn = screen.getByRole("button", { name: /save changes/i });
    await userEvent.click(saveBtn);

    await waitFor(() => {
      expect(portalApi.updateClientProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          first_name: "Jane",
          last_name: "Doe",
        }),
      );
    });
  });

  it("shows password validation errors when all fields are empty", async () => {
    portalApi.getClientProfile.mockResolvedValue({ data: mockClient });
    setup();
    await waitForLoad();

    const changeBtn = screen.getByRole("button", { name: /change password/i });
    await userEvent.click(changeBtn);

    await waitFor(() => {
      expect(
        screen.getByText("Current password is required."),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("New password is required.")).toBeInTheDocument();
    expect(authApi.updatePassword).not.toHaveBeenCalled();
  });

  it("shows error when new passwords do not match", async () => {
    portalApi.getClientProfile.mockResolvedValue({ data: mockClient });
    setup();
    await waitForLoad();

    await userEvent.type(
      screen.getByLabelText(/current password/i),
      "OldPass1!",
    );
    await userEvent.type(screen.getByLabelText(/^new password/i), "NewPass1!");
    await userEvent.type(
      screen.getByLabelText(/confirm new password/i),
      "Different1!",
    );

    const changeBtn = screen.getByRole("button", { name: /change password/i });
    await userEvent.click(changeBtn);

    await waitFor(() => {
      expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    });
    expect(authApi.updatePassword).not.toHaveBeenCalled();
  });

  it("calls updatePassword with correct payload on valid submit", async () => {
    portalApi.getClientProfile.mockResolvedValue({ data: mockClient });
    authApi.updatePassword.mockResolvedValue({});
    setup();
    await waitForLoad();

    await userEvent.type(
      screen.getByLabelText(/current password/i),
      "OldPass1!",
    );
    await userEvent.type(screen.getByLabelText(/^new password/i), "NewPass1!");
    await userEvent.type(
      screen.getByLabelText(/confirm new password/i),
      "NewPass1!",
    );

    const changeBtn = screen.getByRole("button", { name: /change password/i });
    await userEvent.click(changeBtn);

    await waitFor(() => {
      expect(authApi.updatePassword).toHaveBeenCalledWith({
        current_password: "OldPass1!",
        new_password: "NewPass1!",
      });
    });
  });

  it("clears password form after successful password change", async () => {
    portalApi.getClientProfile.mockResolvedValue({ data: mockClient });
    authApi.updatePassword.mockResolvedValue({});
    setup();
    await waitForLoad();

    const currentPwInput = screen.getByLabelText(/current password/i);
    const newPwInput = screen.getByLabelText(/^new password/i);
    const confirmPwInput = screen.getByLabelText(/confirm new password/i);

    await userEvent.type(currentPwInput, "OldPass1!");
    await userEvent.type(newPwInput, "NewPass1!");
    await userEvent.type(confirmPwInput, "NewPass1!");

    await userEvent.click(
      screen.getByRole("button", { name: /change password/i }),
    );

    await waitFor(() => {
      expect(currentPwInput).toHaveValue("");
      expect(newPwInput).toHaveValue("");
      expect(confirmPwInput).toHaveValue("");
    });
  });
});

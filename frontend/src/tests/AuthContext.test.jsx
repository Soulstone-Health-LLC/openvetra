import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext.js";
import { AuthProvider } from "../context/AuthContext.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/auth.js", () => ({
  getProfile: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}));

import * as authApi from "../api/auth.js";

// Helper consumer component
const AuthConsumer = () => {
  const { user, loading, login, logout } = useContext(AuthContext);
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="user">{user ? user.email : "null"}</span>
      <button onClick={() => login("a@b.com", "pw")}>Login</button>
      <button onClick={() => logout()}>Logout</button>
    </div>
  );
};

describe("AuthProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // localStorage is cleared automatically by setup.js beforeEach
  });

  afterEach(() => {
    // no-op — setup.js handles cleanup
  });

  it("starts in loading state and resolves user from getProfile", async () => {
    authApi.getProfile.mockResolvedValue({ data: { email: "user@test.com", _id: "u1" } });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    // Initially loading=true
    expect(screen.getByTestId("loading").textContent).toBe("true");

    // After getProfile resolves
    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("false");
    });
    expect(screen.getByTestId("user").textContent).toBe("user@test.com");
  });

  it("sets user to null when getProfile fails", async () => {
    authApi.getProfile.mockRejectedValue(new Error("Unauthorized"));

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("false");
    });
    expect(screen.getByTestId("user").textContent).toBe("null");
  });

  it("login updates user state", async () => {
    authApi.getProfile.mockRejectedValue(new Error("Unauthorized"));
    authApi.login.mockResolvedValue({ data: { email: "new@test.com", _id: "u2" } });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    // Wait for initial load to settle
    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("false");
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /login/i }));

    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("new@test.com");
    });
    expect(authApi.login).toHaveBeenCalledWith({ email: "a@b.com", password: "pw" });
  });

  it("logout clears user state", async () => {
    authApi.getProfile.mockResolvedValue({ data: { email: "me@test.com", _id: "u1" } });
    authApi.logout.mockResolvedValue({});

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("me@test.com");
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /logout/i }));

    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("null");
    });
  });

  it("persists user in localStorage after login", async () => {
    authApi.getProfile.mockRejectedValue(new Error("Unauthorized"));
    authApi.login.mockResolvedValue({ data: { email: "saved@test.com", _id: "u3" } });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("false");
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /login/i }));

    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("saved@test.com");
    });

    const stored = JSON.parse(localStorage.getItem("user"));
    expect(stored.email).toBe("saved@test.com");
  });
});

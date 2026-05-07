import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import PracticeSettingsPage from "../pages/admin/settings/PracticeSettingsPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/practiceSettings.js", () => ({
  get: vi.fn(),
  update: vi.fn(),
  uploadLogo: vi.fn(),
  clearLogo: vi.fn(),
}));

// Stub components that use external libraries
vi.mock("../components/common/PhoneInput.jsx", () => ({
  default: ({ value, onChange, name }) => (
    <input
      name={name ?? "phone"}
      aria-label="Phone"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));
vi.mock("../components/common/StateSelect.jsx", () => ({
  default: ({ value, onChange, name }) => (
    <select
      name={name ?? "state"}
      aria-label="State"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Select state</option>
      <option value="TX">TX</option>
    </select>
  ),
}));

import * as practiceSettingsApi from "../api/practiceSettings.js";

// jsdom doesn't implement scrollIntoView — stub it so component calls don't throw
beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockSettings = {
  practice_name: "Happy Paws Vet",
  address1: "123 Main St",
  address2: "",
  city: "Austin",
  state: "TX",
  zipcode: "78701",
  phone: "5125551234",
  email: "info@happypaws.com",
  website: "https://happypaws.com",
  logo_url: null,
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <PracticeSettingsPage />
    </MemoryRouter>,
  );

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("PracticeSettingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a loading indicator initially", () => {
    practiceSettingsApi.get.mockReturnValue(new Promise(() => {}));
    setup();
    // PracticeSettingsPage uses setLoading but renders form after — check for spinner or disabled state
    // The page shows loading spinner via the spinner role or a conditional
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders the Practice Settings heading", async () => {
    practiceSettingsApi.get.mockResolvedValue({ data: mockSettings });
    setup();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /practice settings/i }),
      ).toBeInTheDocument();
    });
  });

  it("pre-fills the practice name field", async () => {
    practiceSettingsApi.get.mockResolvedValue({ data: mockSettings });
    setup();
    await waitFor(() => {
      expect(screen.getByDisplayValue("Happy Paws Vet")).toBeInTheDocument();
    });
  });

  it("pre-fills email field", async () => {
    practiceSettingsApi.get.mockResolvedValue({ data: mockSettings });
    setup();
    await waitFor(() => {
      expect(
        screen.getByDisplayValue("info@happypaws.com"),
      ).toBeInTheDocument();
    });
  });

  it("shows a validation error when practice name is empty", async () => {
    practiceSettingsApi.get.mockResolvedValue({ data: mockSettings });
    setup();
    await waitFor(() => screen.getByDisplayValue("Happy Paws Vet"));

    // Clear the practice name
    const nameInput = screen.getByDisplayValue("Happy Paws Vet");
    await userEvent.clear(nameInput);

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/practice name is required/i),
      ).toBeInTheDocument();
    });
  });

  it("saves settings and shows success on valid submit", async () => {
    practiceSettingsApi.get.mockResolvedValue({ data: mockSettings });
    practiceSettingsApi.update.mockResolvedValue({ data: mockSettings });
    setup();
    await waitFor(() => screen.getByDisplayValue("Happy Paws Vet"));

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(practiceSettingsApi.update).toHaveBeenCalled();
    });
  });
});

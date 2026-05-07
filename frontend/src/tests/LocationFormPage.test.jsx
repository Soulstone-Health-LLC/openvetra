import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import LocationFormPage from "../pages/admin/locations/LocationFormPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/locations.js", () => ({
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

import * as locationsApi from "../api/locations.js";

// jsdom doesn't implement scrollIntoView — stub it to prevent unhandled rejection
beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockLocation = {
  _id: "l1",
  name: "Main Clinic",
  address_line1: "123 Main St",
  address_line2: "",
  city: "Austin",
  state: "TX",
  zip_code: "78701",
  phone: "5121234567",
  email: "main@clinic.com",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const setupNew = () =>
  render(
    <MemoryRouter initialEntries={["/admin/locations/new"]}>
      <Routes>
        <Route path="/admin/locations/new" element={<LocationFormPage />} />
        <Route path="/admin/locations" element={<div>Locations List</div>} />
        <Route
          path="/admin/locations/:id"
          element={<div>Location Detail</div>}
        />
      </Routes>
    </MemoryRouter>,
  );

const setupEdit = () =>
  render(
    <MemoryRouter initialEntries={["/admin/locations/l1/edit"]}>
      <Routes>
        <Route
          path="/admin/locations/:id/edit"
          element={<LocationFormPage />}
        />
        <Route
          path="/admin/locations/:id"
          element={<div>Location Detail</div>}
        />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("LocationFormPage — new location", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders Add Location heading", () => {
    setupNew();
    expect(
      screen.getByRole("heading", { name: /add location/i }),
    ).toBeInTheDocument();
  });

  it("shows a Back link", () => {
    setupNew();
    expect(screen.getByRole("link", { name: /back/i })).toBeInTheDocument();
  });

  it("shows validation errors when submitting blank form", async () => {
    setupNew();
    await userEvent.click(
      screen.getByRole("button", { name: /add location/i }),
    );

    await waitFor(() => {
      expect(screen.getByText(/name is required/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/address is required/i)).toBeInTheDocument();
  });

  it("calls create API and navigates on success", async () => {
    locationsApi.create.mockResolvedValue({
      data: { _id: "l2", name: "New Clinic" },
    });
    setupNew();

    await userEvent.type(screen.getByLabelText(/^name/i), "New Clinic");
    await userEvent.type(
      screen.getByLabelText(/address line 1/i),
      "100 New St",
    );
    await userEvent.type(screen.getByLabelText(/city/i), "Austin");
    // State is a select
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /state/i }),
      "TX",
    );
    await userEvent.type(screen.getByLabelText(/zip/i), "78702");
    await userEvent.click(
      screen.getByRole("button", { name: /add location/i }),
    );

    await waitFor(() => {
      expect(locationsApi.create).toHaveBeenCalled();
    });
    expect(screen.getByText("Locations List")).toBeInTheDocument();
  });

  it("shows an error alert when API call fails", async () => {
    locationsApi.create.mockRejectedValue({
      response: { data: { message: "Failed to save." } },
    });
    setupNew();

    await userEvent.type(screen.getByLabelText(/^name/i), "New Clinic");
    await userEvent.type(
      screen.getByLabelText(/address line 1/i),
      "100 New St",
    );
    await userEvent.type(screen.getByLabelText(/city/i), "Austin");
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /state/i }),
      "TX",
    );
    await userEvent.type(screen.getByLabelText(/zip/i), "78702");
    await userEvent.click(
      screen.getByRole("button", { name: /add location/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText(/failed to save/i)).toBeInTheDocument();
  });
});

describe("LocationFormPage — edit location", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a loading spinner while fetching", () => {
    locationsApi.getById.mockReturnValue(new Promise(() => {}));
    setupEdit();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders Edit Location heading after load", async () => {
    locationsApi.getById.mockResolvedValue({ data: mockLocation });
    setupEdit();
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("heading", { name: /edit location/i }),
    ).toBeInTheDocument();
  });

  it("pre-fills form fields with existing data", async () => {
    locationsApi.getById.mockResolvedValue({ data: mockLocation });
    setupEdit();
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );

    expect(screen.getByDisplayValue("Main Clinic")).toBeInTheDocument();
    expect(screen.getByDisplayValue("123 Main St")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Austin")).toBeInTheDocument();
  });

  it("calls update API on submit", async () => {
    locationsApi.getById.mockResolvedValue({ data: mockLocation });
    locationsApi.update.mockResolvedValue({
      data: { ...mockLocation, name: "Updated Clinic" },
    });
    setupEdit();
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );

    await userEvent.clear(screen.getByDisplayValue("Main Clinic"));
    await userEvent.type(screen.getByLabelText(/^name/i), "Updated Clinic");
    await userEvent.click(
      screen.getByRole("button", { name: /save changes/i }),
    );

    await waitFor(() => expect(locationsApi.update).toHaveBeenCalled());
  });

  it("shows an error alert when load fails", async () => {
    locationsApi.getById.mockRejectedValue(new Error("Not found"));
    setupEdit();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText(/failed to load location/i)).toBeInTheDocument();
  });
});

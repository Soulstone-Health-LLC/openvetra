import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import LocationsPage from "../pages/admin/locations/LocationsPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/locations.js", () => ({
  getAll: vi.fn(),
  activate: vi.fn(),
  deactivate: vi.fn(),
}));
vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: () => null,
}));

import * as locationsApi from "../api/locations.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockLocations = [
  {
    _id: "l1",
    name: "Main Clinic",
    address_line1: "123 Main St",
    city: "Austin",
    state: "TX",
    zip_code: "78701",
    phone: "5121234567",
    email: "main@clinic.com",
    is_active: true,
  },
  {
    _id: "l2",
    name: "Downtown Branch",
    address_line1: "456 Oak Ave",
    city: "Dallas",
    state: "TX",
    zip_code: "75201",
    phone: null,
    email: null,
    is_active: true,
  },
  {
    _id: "l3",
    name: "Old Office",
    address_line1: "789 Pine Rd",
    city: "Houston",
    state: "TX",
    zip_code: "77001",
    phone: null,
    email: null,
    is_active: false,
  },
];

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <LocationsPage />
    </MemoryRouter>,
  );

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("LocationsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the page heading", () => {
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });
    setup();
    expect(
      screen.getByRole("heading", { name: /locations/i }),
    ).toBeInTheDocument();
  });

  it("shows a loading indicator initially", () => {
    locationsApi.getAll.mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders active location names as links after load", async () => {
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });
    setup();
    await waitForLoad();

    expect(
      screen.getByRole("link", { name: /main clinic/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /downtown branch/i }),
    ).toBeInTheDocument();
    // inactive filtered out by default
    expect(
      screen.queryByRole("link", { name: /old office/i }),
    ).not.toBeInTheDocument();
  });

  it("shows city and state in the address column", async () => {
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });
    setup();
    await waitForLoad();

    expect(screen.getByText("Austin, TX")).toBeInTheDocument();
    expect(screen.getByText("Dallas, TX")).toBeInTheDocument();
  });

  it("shows formatted phone number", async () => {
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });
    setup();
    await waitForLoad();

    expect(screen.getByText("(512) 123-4567")).toBeInTheDocument();
  });

  it("shows inactive locations when status filter set to inactive", async () => {
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });
    setup();
    await waitForLoad();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /status/i }),
      "inactive",
    );

    expect(
      screen.getByRole("link", { name: /old office/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /main clinic/i }),
    ).not.toBeInTheDocument();
  });

  it("shows all locations when status filter set to all", async () => {
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });
    setup();
    await waitForLoad();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /status/i }),
      "all",
    );

    expect(
      screen.getByRole("link", { name: /main clinic/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /old office/i }),
    ).toBeInTheDocument();
  });

  it("filters by search text", async () => {
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });
    setup();
    await waitForLoad();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /status/i }),
      "all",
    );
    await userEvent.type(screen.getByRole("searchbox"), "dallas");

    expect(
      screen.getByRole("link", { name: /downtown branch/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /main clinic/i }),
    ).not.toBeInTheDocument();
  });

  it("shows empty state when no locations match filters", async () => {
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });
    setup();
    await waitForLoad();

    await userEvent.type(screen.getByRole("searchbox"), "zzznomatch");

    await waitFor(() => {
      expect(screen.getByText(/no locations found/i)).toBeInTheDocument();
    });
  });

  it("shows an error alert when API call fails", async () => {
    locationsApi.getAll.mockRejectedValue(new Error("Network error"));
    setup();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByText(/failed to load locations/i)).toBeInTheDocument();
  });

  it("renders an Add Location link", async () => {
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });
    setup();
    await waitForLoad();
    expect(
      screen.getByRole("link", { name: /add location/i }),
    ).toBeInTheDocument();
  });
});

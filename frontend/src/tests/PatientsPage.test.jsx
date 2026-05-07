import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import PatientsPage from "../pages/admin/patients/PatientsPage.jsx";

// ─── API mocks ────────────────────────────────────────────────────────────────

vi.mock("../api/patients.js", () => ({
  getAll: vi.fn(),
}));
vi.mock("../api/locations.js", () => ({
  getAll: vi.fn(),
}));

import * as patientsApi from "../api/patients.js";
import * as locationsApi from "../api/locations.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockLocations = [{ _id: "l1", name: "Main Clinic", is_active: true }];

const mockPatients = [
  {
    _id: "p1",
    name: "Max",
    species: "canine",
    breed: "Labrador",
    primary_client_id: "c1",
    primaryClient: { _id: "c1", first_name: "Jane", last_name: "Smith" },
    additional_client_ids: [],
    location_id: "l1",
    is_active: true,
    is_deceased: false,
  },
  {
    _id: "p2",
    name: "Luna",
    species: "feline",
    breed: "Siamese",
    primary_client_id: "c2",
    primaryClient: { _id: "c2", first_name: "Bob", last_name: "Jones" },
    additional_client_ids: [],
    location_id: "l1",
    is_active: true,
    is_deceased: false,
  },
  {
    _id: "p3",
    name: "Bella",
    species: "canine",
    breed: null,
    primary_client_id: "c1",
    primaryClient: { _id: "c1", first_name: "Jane", last_name: "Smith" },
    additional_client_ids: [],
    location_id: null,
    is_active: false,
    is_deceased: false,
  },
];

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <PatientsPage />
    </MemoryRouter>,
  );

/** Mock patientsApi.getAll with server-side filtering behaviour. */
const resolvedApis = () => {
  patientsApi.getAll.mockImplementation(
    ({ status = "active", species, search } = {}) => {
      let filtered = [...mockPatients];
      if (status === "active")
        filtered = filtered.filter(
          (p) => p.is_active !== false && !p.is_deceased,
        );
      else if (status === "inactive")
        filtered = filtered.filter(
          (p) => p.is_active === false && !p.is_deceased,
        );
      else if (status === "deceased")
        filtered = filtered.filter((p) => p.is_deceased);
      if (species) filtered = filtered.filter((p) => p.species === species);
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.primaryClient
              ? `${p.primaryClient.first_name} ${p.primaryClient.last_name}`
                  .toLowerCase()
                  .includes(q)
              : false),
        );
      }
      return Promise.resolve({
        data: { data: filtered, total: filtered.length, pages: 1 },
      });
    },
  );
  locationsApi.getAll.mockResolvedValue({ data: mockLocations });
};

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("PatientsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the page heading", () => {
    resolvedApis();
    setup();
    expect(
      screen.getByRole("heading", { name: /patients/i }),
    ).toBeInTheDocument();
  });

  it("shows a loading indicator initially", () => {
    patientsApi.getAll.mockReturnValue(new Promise(() => {}));
    locationsApi.getAll.mockReturnValue(new Promise(() => {}));

    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders active patients in the list by default", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    // Default filter is "active" — shows Max and Luna, not Bella
    expect(screen.getByRole("link", { name: /max/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /luna/i })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /bella/i }),
    ).not.toBeInTheDocument();
  });

  it("shows client names in the table", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(
      screen.getByRole("link", { name: /jane smith/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /bob jones/i }),
    ).toBeInTheDocument();
  });

  it("shows location name in the table", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(screen.getAllByText(/main clinic/i).length).toBeGreaterThan(0);
  });

  it("shows inactive patients when status filter is set to inactive", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const statusSelect = screen.getByRole("combobox", { name: /status/i });
    await userEvent.selectOptions(statusSelect, "inactive");

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /bella/i })).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("link", { name: /max/i }),
    ).not.toBeInTheDocument();
  });

  it("filters by species", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const speciesSelect = screen.getByRole("combobox", { name: /species/i });
    await userEvent.selectOptions(speciesSelect, "feline");

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /luna/i })).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("link", { name: /max/i }),
    ).not.toBeInTheDocument();
  });

  it("filters by search text (patient name)", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const searchInput = screen.getByRole("searchbox");
    await userEvent.type(searchInput, "max");

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /max/i })).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("link", { name: /luna/i }),
    ).not.toBeInTheDocument();
  });

  it("filters by search text (client name)", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const searchInput = screen.getByRole("searchbox");
    await userEvent.type(searchInput, "bob");

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /luna/i })).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("link", { name: /max/i }),
    ).not.toBeInTheDocument();
  });

  it("shows empty state when no patients match filters", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const searchInput = screen.getByRole("searchbox");
    await userEvent.type(searchInput, "zzznomatch");

    await waitFor(() => {
      expect(screen.getByText(/no patients found/i)).toBeInTheDocument();
    });
  });

  it("shows an error message when API call fails", async () => {
    patientsApi.getAll.mockRejectedValue(new Error("Network error"));
    locationsApi.getAll.mockResolvedValue({ data: [] });

    setup();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByText(/failed to load patients/i)).toBeInTheDocument();
  });

  it("renders an Add Patient link", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(
      screen.getByRole("link", { name: /add patient/i }),
    ).toBeInTheDocument();
  });

  it("shows deceased status in table for deceased patients", async () => {
    patientsApi.getAll.mockResolvedValue({
      data: {
        data: [{ ...mockPatients[0], is_deceased: true }, mockPatients[1]],
        total: 2,
        pages: 1,
      },
    });
    locationsApi.getAll.mockResolvedValue({ data: mockLocations });

    setup();
    await waitForLoad();

    await waitFor(() => {
      const table = screen.getByRole("table", { name: /patients/i });
      expect(within(table).getByText("Deceased")).toBeInTheDocument();
    });
  });
});

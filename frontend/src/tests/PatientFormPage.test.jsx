import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PatientFormPage from "../pages/admin/patients/PatientFormPage.jsx";

// ─── API mocks ────────────────────────────────────────────────────────────────

vi.mock("../api/patients.js", () => ({
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));
vi.mock("../api/clients.js", () => ({
  getAll: vi.fn(),
}));
vi.mock("../api/locations.js", () => ({
  getAll: vi.fn(),
}));

import * as patientsApi from "../api/patients.js";
import * as clientsApi from "../api/clients.js";
import * as locationsApi from "../api/locations.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockClients = [
  { _id: "c1", first_name: "Jane", last_name: "Smith", is_active: true },
  { _id: "c2", first_name: "Bob", last_name: "Jones", is_active: true },
];

const mockLocations = [{ _id: "l1", name: "Main Clinic", is_active: true }];

const mockPatient = {
  _id: "p1",
  name: "Max",
  species: "canine",
  breed: "Labrador",
  sex: "male",
  is_altered: false,
  date_of_birth: "2018-06-01T00:00:00.000Z",
  approximate_age: "",
  color: "Yellow",
  microchip_number: "1234567890",
  primary_client_id: "c1",
  additional_client_ids: [],
  location_id: "l1",
  notes: "Friendly dog",
};

// ─── helpers ──────────────────────────────────────────────────────────────────

const setupNew = () =>
  render(
    <MemoryRouter initialEntries={["/admin/patients/new"]}>
      <Routes>
        <Route path="/admin/patients/new" element={<PatientFormPage />} />
      </Routes>
    </MemoryRouter>,
  );

const setupEdit = () =>
  render(
    <MemoryRouter initialEntries={["/admin/patients/p1/edit"]}>
      <Routes>
        <Route path="/admin/patients/:id/edit" element={<PatientFormPage />} />
      </Routes>
    </MemoryRouter>,
  );

const resolvedNewApis = () => {
  clientsApi.getAll.mockResolvedValue({
    data: { data: mockClients, total: mockClients.length, pages: 1, page: 1 },
  });
  locationsApi.getAll.mockResolvedValue({ data: mockLocations });
};

const resolvedEditApis = () => {
  clientsApi.getAll.mockResolvedValue({
    data: { data: mockClients, total: mockClients.length, pages: 1, page: 1 },
  });
  locationsApi.getAll.mockResolvedValue({ data: mockLocations });
  patientsApi.getById.mockResolvedValue({ data: mockPatient });
};

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("PatientFormPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("new patient mode", () => {
    it("renders the Add Patient heading", async () => {
      resolvedNewApis();
      setupNew();
      await waitForLoad();
      expect(
        screen.getByRole("heading", { name: /add patient/i }),
      ).toBeInTheDocument();
    });

    it("renders all required field labels", async () => {
      resolvedNewApis();
      setupNew();
      await waitForLoad();

      expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/species/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/primary client/i)).toBeInTheDocument();
    });

    it("shows client names in search results", async () => {
      resolvedNewApis();
      setupNew();
      await waitForLoad();

      await userEvent.click(screen.getByPlaceholderText(/primary client/i));

      await waitFor(() => {
        expect(
          screen.getByRole("option", { name: /jane smith/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("option", { name: /bob jones/i }),
        ).toBeInTheDocument();
      });
    });

    it("populates location dropdown with location names", async () => {
      resolvedNewApis();
      setupNew();
      await waitForLoad();

      expect(
        screen.getByRole("option", { name: /main clinic/i }),
      ).toBeInTheDocument();
    });

    it("shows validation errors when required fields are empty", async () => {
      resolvedNewApis();
      setupNew();
      await waitForLoad();

      await userEvent.click(
        screen.getByRole("button", { name: /add patient/i }),
      );

      await waitFor(() => {
        expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      });
      expect(screen.getByText(/species is required/i)).toBeInTheDocument();
      expect(
        screen.getByText(/primary client is required/i),
      ).toBeInTheDocument();
    });

    it("calls create API and redirects on successful submit", async () => {
      resolvedNewApis();
      patientsApi.create.mockResolvedValue({ data: { _id: "p-new" } });
      setupNew();
      await waitForLoad();

      await userEvent.type(screen.getByLabelText(/^name/i), "Buddy");
      await userEvent.selectOptions(
        screen.getByLabelText(/species/i),
        "canine",
      );
      // ClientPicker: open primary picker dropdown and select Jane Smith
      await userEvent.click(screen.getByPlaceholderText(/primary client/i));
      await userEvent.click(
        await screen.findByRole("option", { name: /jane smith/i }),
      );

      await userEvent.click(
        screen.getByRole("button", { name: /add patient/i }),
      );

      await waitFor(() => {
        expect(patientsApi.create).toHaveBeenCalledWith(
          expect.objectContaining({
            name: "Buddy",
            species: "canine",
            primary_client_id: "c1",
          }),
        );
      });
    });

    it("shows API error on submit failure", async () => {
      resolvedNewApis();
      patientsApi.create.mockRejectedValue({
        response: { data: { message: "Duplicate microchip" } },
      });
      setupNew();
      await waitForLoad();

      await userEvent.type(screen.getByLabelText(/^name/i), "Buddy");
      await userEvent.selectOptions(
        screen.getByLabelText(/species/i),
        "canine",
      );
      await userEvent.click(screen.getByPlaceholderText(/primary client/i));
      await userEvent.click(
        await screen.findByRole("option", { name: /jane smith/i }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: /add patient/i }),
      );

      await waitFor(() => {
        expect(screen.getByText(/duplicate microchip/i)).toBeInTheDocument();
      });
    });
  });

  describe("edit patient mode", () => {
    it("renders the Edit Patient heading", async () => {
      resolvedEditApis();
      setupEdit();
      await waitForLoad();
      expect(
        screen.getByRole("heading", { name: /edit patient/i }),
      ).toBeInTheDocument();
    });

    it("pre-populates form fields from patient data", async () => {
      resolvedEditApis();
      setupEdit();
      await waitForLoad();

      expect(screen.getByDisplayValue("Max")).toBeInTheDocument();
      expect(screen.getByDisplayValue("Labrador")).toBeInTheDocument();
      expect(screen.getByDisplayValue("Yellow")).toBeInTheDocument();
      expect(screen.getByDisplayValue("1234567890")).toBeInTheDocument();
    });

    it("calls update API on submit", async () => {
      resolvedEditApis();
      patientsApi.update.mockResolvedValue({ data: { _id: "p1" } });
      setupEdit();
      await waitForLoad();

      // Clear and update the name field
      const nameInput = screen.getByDisplayValue("Max");
      await userEvent.clear(nameInput);
      await userEvent.type(nameInput, "MaxUpdated");

      await userEvent.click(
        screen.getByRole("button", { name: /save changes/i }),
      );

      await waitFor(() => {
        expect(patientsApi.update).toHaveBeenCalledWith(
          "p1",
          expect.objectContaining({ name: "MaxUpdated" }),
        );
      });
    });
  });

  it("shows loading spinner on form data fetch", () => {
    clientsApi.getAll.mockReturnValue(new Promise(() => {}));
    locationsApi.getAll.mockReturnValue(new Promise(() => {}));
    setupNew();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("shows API error when form data fails to load", async () => {
    clientsApi.getAll.mockRejectedValue(new Error("Network error"));
    locationsApi.getAll.mockRejectedValue(new Error("Network error"));
    setupNew();
    await waitFor(() => {
      expect(screen.getByText(/failed to load form data/i)).toBeInTheDocument();
    });
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import ClientsPage from "../pages/admin/clients/ClientsPage.jsx";

// ─── API mocks ────────────────────────────────────────────────────────────────

vi.mock("../api/clients.js", () => ({
  getAll: vi.fn(),
}));

import * as clientsApi from "../api/clients.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockClients = [
  {
    _id: "c1",
    first_name: "Jane",
    last_name: "Smith",
    email: "jane@example.com",
    phone: "5551234567",
    city: "Austin",
    patient_count: 2,
    portal_user_id: "u1",
    is_active: true,
  },
  {
    _id: "c2",
    first_name: "Bob",
    last_name: "Jones",
    email: "bob@example.com",
    phone: "5559876543",
    city: "Dallas",
    patient_count: 0,
    portal_user_id: null,
    is_active: true,
  },
  {
    _id: "c3",
    first_name: "Alice",
    last_name: "Brown",
    email: null,
    phone: null,
    city: null,
    patient_count: 1,
    portal_user_id: null,
    is_active: false,
  },
];

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <ClientsPage />
    </MemoryRouter>,
  );

const resolvedApis = () => {
  clientsApi.getAll.mockImplementation(({ status = "active", search } = {}) => {
    let filtered = [...mockClients];
    if (status === "active") filtered = filtered.filter((c) => c.is_active);
    else if (status === "inactive")
      filtered = filtered.filter((c) => !c.is_active);
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (c) =>
          `${c.first_name} ${c.last_name}`.toLowerCase().includes(q) ||
          (c.email && c.email.toLowerCase().includes(q)),
      );
    }
    return Promise.resolve({
      data: { data: filtered, total: filtered.length, pages: 1 },
    });
  });
};

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("ClientsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the page heading", () => {
    resolvedApis();
    setup();
    expect(
      screen.getByRole("heading", { name: /clients/i }),
    ).toBeInTheDocument();
  });

  it("shows a loading indicator initially", () => {
    clientsApi.getAll.mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders client names as links", async () => {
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

  it("shows email addresses", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(screen.getByText("jane@example.com")).toBeInTheDocument();
    expect(screen.getByText("bob@example.com")).toBeInTheDocument();
  });

  it("shows formatted phone numbers", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(screen.getByText("(555) 123-4567")).toBeInTheDocument();
    expect(screen.getByText("(555) 987-6543")).toBeInTheDocument();
  });

  it("shows patient counts", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    // Jane has 2 patients, Bob has 0
    const rows = screen.getAllByRole("row");
    // row[0] = header; row[1] = Jane; row[2] = Bob
    expect(rows[1]).toHaveTextContent("2");
    expect(rows[2]).toHaveTextContent("0");
  });

  it("shows portal Active badge for clients with portal access", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    // Jane has portal_user_id → "Active"; Bob does not → "None"
    expect(screen.getAllByText("Active").length).toBeGreaterThan(0);
    expect(screen.getAllByText("None").length).toBeGreaterThan(0);
  });

  it("shows an error message when the API call fails", async () => {
    clientsApi.getAll.mockRejectedValue(new Error("Network error"));
    setup();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByText(/failed to load clients/i)).toBeInTheDocument();
  });

  it("renders an Add Client link", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    expect(
      screen.getByRole("link", { name: /add client/i }),
    ).toBeInTheDocument();
  });

  it("shows empty state when no clients match filters", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const searchInput = screen.getByRole("searchbox");
    await userEvent.type(searchInput, "zzznomatch");

    await waitFor(() => {
      expect(screen.getByText(/no clients found/i)).toBeInTheDocument();
    });
  });

  it("shows inactive clients when status filter is set to inactive", async () => {
    resolvedApis();
    setup();
    await waitForLoad();

    const statusSelect = screen.getByRole("combobox", { name: /status/i });
    await userEvent.selectOptions(statusSelect, "inactive");

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: /alice brown/i }),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("link", { name: /jane smith/i }),
    ).not.toBeInTheDocument();
  });
});

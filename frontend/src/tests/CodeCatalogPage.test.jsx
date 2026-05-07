import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import CodeCatalogPage from "../pages/admin/codes/CodeCatalogPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/codes.js", () => ({
  getAll: vi.fn(),
  activate: vi.fn(),
  deactivate: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: () => null,
}));

import * as codesApi from "../api/codes.js";

// ─── fixtures ─────────────────────────────────────────────────────────────────

const mockCodes = [
  {
    _id: "c1",
    code: "A001",
    description: "Canine Parvovirus",
    code_type: "diagnosis",
    is_active: true,
  },
  {
    _id: "c2",
    code: "V001",
    description: "Rabies Vaccine",
    code_type: "vaccine",
    is_active: true,
  },
  {
    _id: "c3",
    code: "M001",
    description: "Amoxicillin",
    code_type: "medication",
    is_active: false,
  },
];

// ─── helpers ──────────────────────────────────────────────────────────────────

const setup = () =>
  render(
    <MemoryRouter>
      <CodeCatalogPage />
    </MemoryRouter>,
  );

const waitForLoad = () =>
  waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());

// ─── tests ────────────────────────────────────────────────────────────────────

describe("CodeCatalogPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the page heading", () => {
    codesApi.getAll.mockReturnValue(new Promise(() => {}));
    setup();
    expect(
      screen.getByRole("heading", { name: /code catalog/i }),
    ).toBeInTheDocument();
  });

  it("shows a loading indicator initially", () => {
    codesApi.getAll.mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders code entries after load", async () => {
    codesApi.getAll.mockResolvedValue({ data: mockCodes });
    setup();
    await waitForLoad();

    expect(screen.getByText("A001")).toBeInTheDocument();
    expect(screen.getByText("V001")).toBeInTheDocument();
  });

  it("shows active codes by default (inactive filtered out)", async () => {
    codesApi.getAll.mockResolvedValue({ data: mockCodes });
    setup();
    await waitForLoad();

    // M001 is inactive and default filter is "active"
    expect(screen.queryByText("M001")).not.toBeInTheDocument();
  });

  it("shows inactive codes when filter changed to inactive", async () => {
    codesApi.getAll.mockResolvedValue({ data: mockCodes });
    setup();
    await waitForLoad();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /status/i }),
      "inactive",
    );

    await waitFor(() => {
      expect(screen.getByText("M001")).toBeInTheDocument();
    });
    expect(screen.queryByText("A001")).not.toBeInTheDocument();
  });

  it("filters by code type", async () => {
    codesApi.getAll.mockResolvedValue({ data: mockCodes });
    setup();
    await waitForLoad();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /type/i }),
      "vaccine",
    );

    expect(screen.getByText("V001")).toBeInTheDocument();
    expect(screen.queryByText("A001")).not.toBeInTheDocument();
  });

  it("filters by search text", async () => {
    codesApi.getAll.mockResolvedValue({ data: mockCodes });
    setup();
    await waitForLoad();

    await userEvent.type(screen.getByRole("searchbox"), "parvovirus");

    await waitFor(() => {
      expect(screen.getByText("A001")).toBeInTheDocument();
    });
    expect(screen.queryByText("V001")).not.toBeInTheDocument();
  });

  it("shows an error alert on load failure", async () => {
    codesApi.getAll.mockRejectedValue(new Error("Server error"));
    setup();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(
      screen.getByText(/failed to load code catalog/i),
    ).toBeInTheDocument();
  });

  it("renders an Add Code link", () => {
    codesApi.getAll.mockResolvedValue({ data: [] });
    setup();
    expect(screen.getByRole("link", { name: /add code/i })).toBeInTheDocument();
  });

  it("shows empty state when no codes match", async () => {
    codesApi.getAll.mockResolvedValue({ data: mockCodes });
    setup();
    await waitForLoad();

    await userEvent.type(screen.getByRole("searchbox"), "zzznomatch");

    await waitFor(() => {
      expect(screen.getByText(/no codes found/i)).toBeInTheDocument();
    });
  });
});

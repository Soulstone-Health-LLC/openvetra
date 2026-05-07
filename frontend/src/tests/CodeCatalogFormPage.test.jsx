import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import CodeCatalogFormPage from "../pages/admin/codes/CodeCatalogFormPage.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/codes.js", () => ({
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("../components/common/ConfirmModal.jsx", () => ({
  default: ({ title, onConfirm }) =>
    title ? (
      <div>
        <span>{title}</span>
        <button onClick={onConfirm}>Confirm</button>
      </div>
    ) : null,
}));

vi.mock("../components/common/PercentInput.jsx", () => ({
  default: ({ id, label, value, onChange }) => (
    <div>
      {label && <label htmlFor={id}>{label}</label>}
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  ),
}));

import * as codesApi from "../api/codes.js";

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

const setupNew = () =>
  render(
    <MemoryRouter initialEntries={["/admin/codes/new"]}>
      <Routes>
        <Route path="/admin/codes/new" element={<CodeCatalogFormPage />} />
        <Route path="/admin/codes" element={<div>Codes List</div>} />
      </Routes>
    </MemoryRouter>,
  );

const setupEdit = () =>
  render(
    <MemoryRouter initialEntries={["/admin/codes/code1"]}>
      <Routes>
        <Route path="/admin/codes/:id" element={<CodeCatalogFormPage />} />
        <Route path="/admin/codes" element={<div>Codes List</div>} />
      </Routes>
    </MemoryRouter>,
  );

// ─── tests ────────────────────────────────────────────────────────────────────

describe("CodeCatalogFormPage — new code", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders Add Code heading", () => {
    setupNew();
    expect(
      screen.getByRole("heading", { name: /add code/i }),
    ).toBeInTheDocument();
  });

  it("renders Back link", () => {
    setupNew();
    expect(screen.getByRole("link", { name: /back/i })).toBeInTheDocument();
  });

  it("renders code type select", () => {
    setupNew();
    expect(screen.getByLabelText(/code type/i)).toBeInTheDocument();
  });

  it("shows validation errors when form submitted empty", async () => {
    setupNew();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /add code/i }));
    await waitFor(() => {
      expect(screen.getByText(/code type is required/i)).toBeInTheDocument();
    });
  });

  it("calls create API on valid submission", async () => {
    codesApi.create.mockResolvedValue({ data: { _id: "c1" } });
    setupNew();
    const user = userEvent.setup();

    // Select code type first
    await user.selectOptions(screen.getByLabelText(/code type/i), "service");
    await user.type(screen.getByRole("textbox", { name: /^code/i }), "SVC001");
    await user.type(screen.getByRole("textbox", { name: /description/i }), "Office Visit");

    await user.click(screen.getByRole("button", { name: /add code/i }));
    await waitFor(() => {
      expect(codesApi.create).toHaveBeenCalled();
    });
  });
});

describe("CodeCatalogFormPage — edit code", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    codesApi.getById.mockResolvedValue({
      data: {
        _id: "code1",
        code_type: "service",
        code: "SVC001",
        description: "Office Visit",
        amount: "50.00",
        tax_rate: "0",
      },
    });
  });

  it("renders Edit Code heading", async () => {
    setupEdit();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /edit code/i }),
      ).toBeInTheDocument();
    });
  });

  it("populates form with existing data", async () => {
    setupEdit();
    await waitFor(() => {
      expect(codesApi.getById).toHaveBeenCalledWith("code1");
    });
    await waitFor(() => {
      expect(screen.getByDisplayValue("SVC001")).toBeInTheDocument();
    });
  });

  it("renders Delete button in edit mode", async () => {
    setupEdit();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /delete/i }),
      ).toBeInTheDocument();
    });
  });
});

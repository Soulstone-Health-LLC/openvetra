import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import ActionMenu from "../components/common/ActionMenu.jsx";
import PatientSearchInput from "../components/common/PatientSearchInput.jsx";

// ─── ActionMenu ───────────────────────────────────────────────────────────────

describe("ActionMenu", () => {
  const items = [
    { label: "Edit", onClick: vi.fn() },
    { label: "Delete", onClick: vi.fn(), variant: "danger" },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the trigger button", () => {
    render(<ActionMenu items={items} />);
    expect(screen.getByRole("button", { name: /actions/i })).toBeInTheDocument();
  });

  it("does not show menu items initially", () => {
    render(<ActionMenu items={items} />);
    expect(screen.queryByText("Edit")).not.toBeInTheDocument();
  });

  it("shows menu items after clicking trigger", async () => {
    render(<ActionMenu items={items} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /actions/i }));
    expect(screen.getByText("Edit")).toBeInTheDocument();
    expect(screen.getByText("Delete")).toBeInTheDocument();
  });

  it("calls item onClick when menu item is clicked", async () => {
    const editFn = vi.fn();
    render(
      <ActionMenu items={[{ label: "Edit", onClick: editFn }]} />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /actions/i }));
    await user.click(screen.getByText("Edit"));
    expect(editFn).toHaveBeenCalledTimes(1);
  });

  it("closes menu after clicking an item", async () => {
    const editFn = vi.fn();
    render(
      <ActionMenu items={[{ label: "Edit", onClick: editFn }]} />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /actions/i }));
    await user.click(screen.getByText("Edit"));
    expect(screen.queryByText("Edit")).not.toBeInTheDocument();
  });

  it("renders divider items as hr", async () => {
    const user = userEvent.setup();
    render(
      <ActionMenu
        items={[
          { label: "Edit", onClick: vi.fn() },
          { type: "divider" },
          { label: "Delete", onClick: vi.fn() },
        ]}
      />,
    );
    await user.click(screen.getByRole("button", { name: /actions/i }));
    expect(document.querySelector("hr.dropdown-divider")).toBeInTheDocument();
  });

  it("uses custom ariaLabel for trigger", () => {
    render(<ActionMenu items={items} ariaLabel="Row actions" />);
    expect(screen.getByRole("button", { name: /row actions/i })).toBeInTheDocument();
  });

  it("disables trigger button when disabled prop is true", () => {
    render(<ActionMenu items={items} disabled />);
    expect(screen.getByRole("button", { name: /actions/i })).toBeDisabled();
  });
});

// ─── PatientSearchInput ───────────────────────────────────────────────────────

describe("PatientSearchInput", () => {
  it("renders a search input with label", () => {
    render(<PatientSearchInput onSearch={vi.fn()} />);
    expect(screen.getByLabelText(/patient/i)).toBeInTheDocument();
  });

  it("renders placeholder text", () => {
    render(<PatientSearchInput onSearch={vi.fn()} />);
    expect(
      screen.getByPlaceholderText(/search by patient name/i),
    ).toBeInTheDocument();
  });

  it("calls onSearch when Search button is clicked", async () => {
    const onSearch = vi.fn();
    render(<PatientSearchInput onSearch={onSearch} />);
    const user = userEvent.setup();
    await user.type(screen.getByRole("searchbox"), "Buddy");
    await user.click(screen.getByRole("button", { name: /search/i }));
    expect(onSearch).toHaveBeenCalledWith("Buddy");
  });

  it("calls onSearch when Enter key is pressed", async () => {
    const onSearch = vi.fn();
    render(<PatientSearchInput onSearch={onSearch} />);
    const user = userEvent.setup();
    const input = screen.getByRole("searchbox");
    await user.type(input, "Max{Enter}");
    expect(onSearch).toHaveBeenCalledWith("Max");
  });
});

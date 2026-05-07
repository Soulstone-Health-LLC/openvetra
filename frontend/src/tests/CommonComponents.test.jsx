import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../components/common/ErrorAlert.jsx";
import StatusBadge from "../components/common/StatusBadge.jsx";
import PhoneInput from "../components/common/PhoneInput.jsx";
import CurrencyInput from "../components/common/CurrencyInput.jsx";
import DateInput from "../components/common/DateInput.jsx";
import PercentInput from "../components/common/PercentInput.jsx";
import StateSelect from "../components/common/StateSelect.jsx";
import Pagination from "../components/common/Pagination.jsx";

// ─── LoadingSpinner ────────────────────────────────────────────────────────────

describe("LoadingSpinner", () => {
  it("renders with default message", () => {
    render(<LoadingSpinner />);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders with custom message", () => {
    render(<LoadingSpinner message="Please wait…" />);
    expect(screen.getByText("Please wait…")).toBeInTheDocument();
  });
});

// ─── ErrorAlert ───────────────────────────────────────────────────────────────

describe("ErrorAlert", () => {
  it("renders nothing when error is null", () => {
    const { container } = render(<ErrorAlert error={null} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders nothing when error is undefined", () => {
    const { container } = render(<ErrorAlert />);
    expect(container.firstChild).toBeNull();
  });

  it("renders a string error message", () => {
    render(<ErrorAlert error="Something went wrong" />);
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("renders an Error object message", () => {
    render(<ErrorAlert error={new Error("Network failure")} />);
    expect(screen.getByText("Network failure")).toBeInTheDocument();
  });

  it("renders API response error message", () => {
    const apiError = { response: { data: { message: "Unauthorized" } } };
    render(<ErrorAlert error={apiError} />);
    expect(screen.getByText("Unauthorized")).toBeInTheDocument();
  });

  it("renders dismiss button when onDismiss is provided", () => {
    const onDismiss = vi.fn();
    render(<ErrorAlert error="Error" onDismiss={onDismiss} />);
    const btn = screen.getByRole("button", { name: /dismiss/i });
    expect(btn).toBeInTheDocument();
    fireEvent.click(btn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("does not render dismiss button without onDismiss", () => {
    render(<ErrorAlert error="Error" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

// ─── StatusBadge ──────────────────────────────────────────────────────────────

describe("StatusBadge", () => {
  it("renders the status text", () => {
    render(<StatusBadge status="scheduled" />);
    expect(screen.getByText("scheduled")).toBeInTheDocument();
  });

  it("applies correct Bootstrap badge class for known status", () => {
    render(<StatusBadge status="active" />);
    const badge = screen.getByText("active");
    expect(badge.className).toContain("text-bg-success");
  });

  it("falls back to secondary for unknown status", () => {
    render(<StatusBadge status="unknown-xyz" />);
    const badge = screen.getByText("unknown-xyz");
    expect(badge.className).toContain("text-bg-secondary");
  });

  it("sets aria-label with status value", () => {
    render(<StatusBadge status="pending" />);
    expect(screen.getByLabelText(/status: pending/i)).toBeInTheDocument();
  });

  it("handles null/undefined status gracefully", () => {
    const { container } = render(<StatusBadge status={null} />);
    expect(container.querySelector(".badge")).toBeInTheDocument();
  });
});

// ─── PhoneInput ───────────────────────────────────────────────────────────────

describe("PhoneInput", () => {
  it("renders placeholder text", () => {
    render(<PhoneInput name="phone" id="phone" value="" onChange={vi.fn()} />);
    expect(screen.getByPlaceholderText("(555) 123-4567")).toBeInTheDocument();
  });

  it("formats 10-digit value as (XXX) XXX-XXXX", () => {
    render(
      <PhoneInput name="phone" id="phone" value="5551234567" onChange={vi.fn()} />,
    );
    expect(screen.getByDisplayValue("(555) 123-4567")).toBeInTheDocument();
  });

  it("calls onChange with raw digits", async () => {
    const onChange = vi.fn();
    render(<PhoneInput name="phone" id="phone" value="" onChange={onChange} />);
    const user = userEvent.setup();
    await user.type(screen.getByRole("textbox"), "5551234567");
    expect(onChange).toHaveBeenCalled();
    // Each call passes a synthetic event with raw digits
    const lastCall = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(lastCall.target.name).toBe("phone");
    expect(lastCall.target.value).toMatch(/^\d+$/);
  });

  it("shows error message when isInvalid is true", () => {
    render(
      <PhoneInput
        name="phone"
        id="phone"
        value=""
        onChange={vi.fn()}
        isInvalid
        errorMessage="Invalid phone"
      />,
    );
    expect(screen.getByText("Invalid phone")).toBeInTheDocument();
  });
});

// ─── CurrencyInput ────────────────────────────────────────────────────────────

describe("CurrencyInput", () => {
  it("renders label and $ prefix", () => {
    render(
      <CurrencyInput
        id="amount"
        name="amount"
        label="Amount"
        value=""
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByLabelText("Amount")).toBeInTheDocument();
    expect(screen.getByText("$")).toBeInTheDocument();
  });

  it("formats value on blur", async () => {
    const onChange = vi.fn();
    render(
      <CurrencyInput id="amount" name="amount" value="30" onChange={onChange} />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("textbox"));
    await user.tab(); // trigger blur
    expect(onChange).toHaveBeenCalledWith("30.00");
  });

  it("shows error message", () => {
    render(
      <CurrencyInput
        id="amount"
        name="amount"
        value=""
        onChange={vi.fn()}
        error="Amount is required"
      />,
    );
    expect(screen.getByText("Amount is required")).toBeInTheDocument();
  });

  it("shows required asterisk when required", () => {
    render(
      <CurrencyInput
        id="amount"
        name="amount"
        label="Amount"
        required
        value=""
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText("*")).toBeInTheDocument();
  });
});

// ─── DateInput ────────────────────────────────────────────────────────────────

describe("DateInput", () => {
  it("renders label and date input", () => {
    render(
      <DateInput id="dob" name="dob" label="Date of Birth" value="" onChange={vi.fn()} />,
    );
    expect(screen.getByLabelText("Date of Birth")).toBeInTheDocument();
    expect(document.querySelector('input[type="date"]')).toBeInTheDocument();
  });

  it("renders clear button when value is set", () => {
    render(
      <DateInput id="dob" name="dob" label="DOB" value="2024-01-15" onChange={vi.fn()} />,
    );
    expect(screen.getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });

  it("does not render clear button when value is empty", () => {
    render(
      <DateInput id="dob" name="dob" label="DOB" value="" onChange={vi.fn()} />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("calls onChange with empty string when clear is clicked", () => {
    const onChange = vi.fn();
    render(
      <DateInput id="dob" name="dob" label="DOB" value="2024-01-15" onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /clear/i }));
    expect(onChange).toHaveBeenCalledWith("");
  });
});

// ─── PercentInput ─────────────────────────────────────────────────────────────

describe("PercentInput", () => {
  it("renders label and % suffix", () => {
    render(
      <PercentInput id="tax" name="tax" label="Tax Rate" value="" onChange={vi.fn()} />,
    );
    expect(screen.getByLabelText("Tax Rate")).toBeInTheDocument();
    expect(screen.getByText("%")).toBeInTheDocument();
  });

  it("formats value on blur (strips trailing zeros)", async () => {
    const onChange = vi.fn();
    render(<PercentInput id="tax" name="tax" value="8.50" onChange={onChange} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("textbox"));
    await user.tab();
    expect(onChange).toHaveBeenCalledWith("8.5");
  });

  it("shows error message", () => {
    render(
      <PercentInput
        id="tax"
        name="tax"
        value=""
        onChange={vi.fn()}
        error="Tax rate required"
      />,
    );
    expect(screen.getByText("Tax rate required")).toBeInTheDocument();
  });
});

// ─── StateSelect ──────────────────────────────────────────────────────────────

describe("StateSelect", () => {
  it("renders a select element", () => {
    render(<StateSelect id="state" name="state" value="" onChange={vi.fn()} />);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("includes — Select state — as default option", () => {
    render(<StateSelect id="state" name="state" value="" onChange={vi.fn()} />);
    expect(screen.getByText("— Select state —")).toBeInTheDocument();
  });

  it("includes California option", () => {
    render(<StateSelect id="state" name="state" value="" onChange={vi.fn()} />);
    expect(screen.getByRole("option", { name: /CA — California/i })).toBeInTheDocument();
  });

  it("selects the provided value", () => {
    render(<StateSelect id="state" name="state" value="TX" onChange={vi.fn()} />);
    expect(screen.getByDisplayValue("TX — Texas")).toBeInTheDocument();
  });

  it("applies is-invalid class when isInvalid is true", () => {
    render(
      <StateSelect id="state" name="state" value="" onChange={vi.fn()} isInvalid />,
    );
    expect(document.querySelector("select.is-invalid")).toBeInTheDocument();
  });

  it("shows error message when isInvalid and errorMessage provided", () => {
    render(
      <StateSelect
        id="state"
        name="state"
        value=""
        onChange={vi.fn()}
        isInvalid
        errorMessage="State is required"
      />,
    );
    expect(screen.getByText("State is required")).toBeInTheDocument();
  });
});

// ─── Pagination ───────────────────────────────────────────────────────────────

describe("Pagination", () => {
  it("renders nothing when totalPages is 1 and no item count", () => {
    const { container } = render(
      <Pagination page={1} totalPages={1} onPageChange={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders page count when totalItems and perPage provided", () => {
    render(
      <Pagination
        page={1}
        totalPages={3}
        onPageChange={vi.fn()}
        totalItems={60}
        perPage={25}
      />,
    );
    expect(screen.getByText(/showing 1–25 of 60/i)).toBeInTheDocument();
  });

  it("renders navigation when totalPages > 1", () => {
    render(
      <Pagination page={1} totalPages={3} onPageChange={vi.fn()} />,
    );
    expect(screen.getByRole("navigation", { name: /pagination/i })).toBeInTheDocument();
  });

  it("calls onPageChange when a page button is clicked", () => {
    const onPageChange = vi.fn();
    render(
      <Pagination
        page={1}
        totalPages={5}
        onPageChange={onPageChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("disables Previous button on first page", () => {
    render(
      <Pagination page={1} totalPages={3} onPageChange={vi.fn()} />,
    );
    const prevBtn = screen.getByRole("button", { name: /previous/i });
    expect(prevBtn).toBeDisabled();
  });
});

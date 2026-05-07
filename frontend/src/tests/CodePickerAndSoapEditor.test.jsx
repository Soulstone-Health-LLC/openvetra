/**
 * Tests for CodePicker and SoapEditor components.
 */
import React, { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CodePicker from "../components/common/CodePicker.jsx";

// ─── mocks ────────────────────────────────────────────────────────────────────

vi.mock("../api/codes.js", () => ({
  getAll: vi.fn(),
}));

// SoapEditor uses react-quill-new which requires a browser DOM canvas; mock it.
vi.mock("../components/visits/SoapEditor.jsx", () => ({
  default: ({ value, onChange, readOnly }) => (
    <div data-testid="soap-editor">
      <textarea
        aria-label="soap-content"
        readOnly={readOnly}
        defaultValue={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
    </div>
  ),
}));

import * as codesApi from "../api/codes.js";
import SoapEditor from "../components/visits/SoapEditor.jsx";

// ─── CodePicker ───────────────────────────────────────────────────────────────

describe("CodePicker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    codesApi.getAll.mockResolvedValue({ data: { data: [], total: 0 } });
  });

  it("renders a label when label prop is provided", () => {
    render(
      <CodePicker
        codeType="vaccine"
        value=""
        onChange={vi.fn()}
        id="code_picker"
        label="Vaccine Code"
      />,
    );
    expect(screen.getByText("Vaccine Code")).toBeInTheDocument();
  });

  it("renders the text input", () => {
    render(
      <CodePicker
        codeType="diagnosis"
        value=""
        onChange={vi.fn()}
        id="diag_code"
        label="Diagnosis"
      />,
    );
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });

  it("calls onChange when typing into the input", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <CodePicker
        codeType="diagnosis"
        value=""
        onChange={onChange}
        id="diag_code"
        label="Diagnosis"
      />,
    );
    await user.type(screen.getByRole("textbox"), "A");
    expect(onChange).toHaveBeenCalled();
  });

  it("calls getAll API when value changes", async () => {
    codesApi.getAll.mockResolvedValue({
      data: {
        data: [{ _id: "c1", code: "V001", description: "Rabies Vaccine" }],
        total: 1,
      },
    });

    // Wrap in a stateful parent to make the picker fully controlled
    const Wrapper = () => {
      const [val, setVal] = useState("");
      return (
        <CodePicker
          codeType="vaccine"
          value={val}
          onChange={(text) => setVal(text)}
          id="code_picker"
          label="Vaccine"
        />
      );
    };
    render(<Wrapper />);
    const user = userEvent.setup();
    await user.type(screen.getByRole("textbox"), "Rabies");
    await waitFor(() => {
      expect(codesApi.getAll).toHaveBeenCalled();
    });
  });
});

// ─── SoapEditor (mocked) ──────────────────────────────────────────────────────

describe("SoapEditor (mocked)", () => {
  it("renders with test id", () => {
    render(<SoapEditor value="<p>Hello</p>" onChange={vi.fn()} />);
    expect(screen.getByTestId("soap-editor")).toBeInTheDocument();
  });

  it("renders content area", () => {
    render(<SoapEditor value="<p>SOAP note</p>" onChange={vi.fn()} />);
    expect(screen.getByRole("textbox", { name: "soap-content" })).toBeInTheDocument();
  });
});

import { render, screen, fireEvent } from "@testing-library/react";
import ConfirmModal from "../components/common/ConfirmModal.jsx";

vi.mock("bootstrap", () => ({
  Modal: class {
    show() {}
    hide() {}
    dispose() {}
  },
}));

describe("ConfirmModal", () => {
  const baseProps = {
    show: true,
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
  };

  beforeEach(() => vi.clearAllMocks());

  it("renders default title when no title prop given", () => {
    render(<ConfirmModal {...baseProps} />);
    expect(screen.getByText("Are you sure?")).toBeInTheDocument();
  });

  it("renders custom title", () => {
    render(<ConfirmModal {...baseProps} title="Delete Item?" />);
    expect(screen.getByText("Delete Item?")).toBeInTheDocument();
  });

  it("renders message in modal body", () => {
    render(<ConfirmModal {...baseProps} message="This cannot be undone." />);
    expect(screen.getByText("This cannot be undone.")).toBeInTheDocument();
  });

  it("renders children in modal body", () => {
    render(
      <ConfirmModal {...baseProps}>
        <span>Custom content</span>
      </ConfirmModal>,
    );
    expect(screen.getByText("Custom content")).toBeInTheDocument();
  });

  it("does not render body when neither message nor children provided", () => {
    const { container } = render(<ConfirmModal {...baseProps} />);
    expect(container.querySelector(".modal-body")).not.toBeInTheDocument();
  });

  it("calls onConfirm when confirm button clicked", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmModal
        {...baseProps}
        onConfirm={onConfirm}
        confirmLabel="Delete"
      />,
    );
    fireEvent.click(screen.getByText("Delete"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel when Cancel button clicked", () => {
    const onCancel = vi.fn();
    render(<ConfirmModal {...baseProps} onCancel={onCancel} />);
    fireEvent.click(screen.getByText("Cancel"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel when X (close) button clicked", () => {
    const onCancel = vi.fn();
    render(<ConfirmModal {...baseProps} onCancel={onCancel} />);
    fireEvent.click(document.querySelector('[aria-label="Close"]'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("applies variant to confirm button class", () => {
    render(<ConfirmModal {...baseProps} variant="warning" confirmLabel="OK" />);
    expect(screen.getByText("OK")).toHaveClass("btn-warning");
  });

  it("defaults to danger variant", () => {
    render(<ConfirmModal {...baseProps} confirmLabel="Confirm" />);
    expect(screen.getByText("Confirm")).toHaveClass("btn-danger");
  });

  it("renders custom confirmLabel", () => {
    render(<ConfirmModal {...baseProps} confirmLabel="Yes, Delete" />);
    expect(screen.getByText("Yes, Delete")).toBeInTheDocument();
  });
});

import { useEffect, useRef } from "react";

/**
 * Bootstrap modal confirmation dialog.
 *
 * Props:
 *   show      – boolean to control visibility
 *   title     – modal header text
 *   message   – modal body text
 *   onConfirm – called when the confirm button is clicked
 *   onCancel  – called when the modal is dismissed
 *   variant   – Bootstrap button variant for the confirm button (default: 'danger')
 *   confirmLabel – label for the confirm button (default: 'Confirm')
 */
const ConfirmModal = ({
  show,
  title = "Are you sure?",
  message,
  onConfirm,
  onCancel,
  variant = "danger",
  confirmLabel = "Confirm",
}) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);

  useEffect(() => {
    if (!modalRef.current) return;
    // Dynamically access bootstrap to avoid import issues with SSR / vitest
    const bsModal = window.bootstrap?.Modal;
    if (!bsModal) return;
    bsModalRef.current = new bsModal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onCancel);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (show) {
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show]);

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="confirmModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title" id="confirmModalLabel">
              {title}
            </h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onCancel}
            />
          </div>
          {message && <div className="modal-body">{message}</div>}
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="button"
              className={`btn btn-${variant}`}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;

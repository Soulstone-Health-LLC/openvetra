import { useState, useEffect, useRef } from "react";

/**
 * ActionMenu — a reusable three-dots vertical action menu.
 *
 * Props:
 *   items      {Array}   – menu items. Each is one of:
 *                          { label, onClick, variant? ('danger'|'success') }
 *                          { type: 'divider' }
 *   disabled   {boolean} – disables the trigger button
 *   ariaLabel  {string}  – accessible label for the trigger button
 */
const ActionMenu = ({ items = [], disabled = false, ariaLabel = "Actions" }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (triggerRef.current && triggerRef.current.contains(e.target)) return;
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleToggle = (e) => {
    if (open) {
      setOpen(false);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      setPos({
        top: rect.bottom + 2,
        right: window.innerWidth - rect.right,
      });
      setOpen(true);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="btn btn-sm btn-outline-secondary"
        onClick={handleToggle}
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
      >
        <i className="bi bi-three-dots-vertical" aria-hidden="true" />
      </button>

      {open && (
        <ul
          ref={menuRef}
          className="dropdown-menu dropdown-menu-end dropdown-menu-light show"
          style={{
            position: "fixed",
            top: pos.top,
            right: pos.right,
            left: "auto",
            zIndex: 1055,
          }}
        >
          {items.map((item, idx) =>
            item.type === "divider" ? (
              <li key={idx}>
                <hr className="dropdown-divider" />
              </li>
            ) : (
              <li key={idx}>
                <button
                  type="button"
                  className={`dropdown-item${item.variant === "danger" ? " text-danger" : item.variant === "success" ? " text-success" : ""}`}
                  onClick={() => {
                    setOpen(false);
                    item.onClick();
                  }}
                  disabled={disabled}
                >
                  {item.label}
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </>
  );
};

export default ActionMenu;

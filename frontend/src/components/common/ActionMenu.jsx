import { useState, useEffect, useRef } from "react";

/**
 * ActionMenu — a reusable three-dots vertical action menu.
 *
 * Props:
 *   items      {Array}   – menu items. Each is one of:
 *                          { label, onClick, variant? ('danger'|'success') }
 *                          { type: 'divider' }
 *                          { type: 'submenu', label, items[] }
 *   disabled   {boolean} – disables the trigger button
 *   ariaLabel  {string}  – accessible label for the trigger button
 */
const ActionMenu = ({
  items = [],
  disabled = false,
  ariaLabel = "Actions",
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const [submenuIdx, setSubmenuIdx] = useState(null);
  const [submenuPos, setSubmenuPos] = useState({ top: 0, left: 0 });
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const submenuRef = useRef(null);
  const closeSubmenuTimer = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (triggerRef.current?.contains(e.target)) return;
      if (menuRef.current?.contains(e.target)) return;
      if (submenuRef.current?.contains(e.target)) return;
      setOpen(false);
      setSubmenuIdx(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Clean up timer on unmount
  useEffect(() => () => clearTimeout(closeSubmenuTimer.current), []);

  const handleToggle = (e) => {
    if (open) {
      setOpen(false);
      setSubmenuIdx(null);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      setPos({ top: rect.bottom + 2, right: window.innerWidth - rect.right });
      setOpen(true);
    }
  };

  const handleSubmenuEnter = (e, idx) => {
    clearTimeout(closeSubmenuTimer.current);
    const rect = e.currentTarget.getBoundingClientRect();
    const submenuWidth = 180;
    const spaceRight = window.innerWidth - rect.right;
    const posStyle =
      spaceRight >= submenuWidth
        ? { top: rect.top, left: rect.right + 2 }
        : {
            top: rect.top,
            right: window.innerWidth - rect.left + 2,
            left: "auto",
          };
    setSubmenuPos(posStyle);
    setSubmenuIdx(idx);
  };

  const handleSubmenuLeave = () => {
    closeSubmenuTimer.current = setTimeout(() => setSubmenuIdx(null), 150);
  };

  const handleSubmenuPanelEnter = () => clearTimeout(closeSubmenuTimer.current);

  const close = () => {
    setOpen(false);
    setSubmenuIdx(null);
  };

  const renderItem = (item, idx) => {
    if (item.type === "divider") {
      return (
        <li key={idx}>
          <hr className="dropdown-divider" />
        </li>
      );
    }

    if (item.type === "submenu") {
      return (
        <li
          key={idx}
          onMouseEnter={(e) => handleSubmenuEnter(e, idx)}
          onMouseLeave={handleSubmenuLeave}
        >
          <button
            type="button"
            className="dropdown-item d-flex align-items-center justify-content-between gap-3"
          >
            {item.label}
            <i className="bi bi-chevron-right small" aria-hidden="true" />
          </button>
        </li>
      );
    }

    return (
      <li key={idx}>
        <button
          type="button"
          className={`dropdown-item${item.variant === "danger" ? " text-danger" : item.variant === "success" ? " text-success" : ""}`}
          onClick={() => {
            close();
            item.onClick();
          }}
          disabled={disabled}
        >
          {item.label}
        </button>
      </li>
    );
  };

  const activeSubmenu = submenuIdx !== null ? items[submenuIdx] : null;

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
          {items.map(renderItem)}
        </ul>
      )}

      {open && activeSubmenu?.type === "submenu" && (
        <ul
          ref={submenuRef}
          className="dropdown-menu dropdown-menu-light show"
          style={{ position: "fixed", ...submenuPos, zIndex: 1056 }}
          onMouseEnter={handleSubmenuPanelEnter}
          onMouseLeave={handleSubmenuLeave}
        >
          {activeSubmenu.items.map((subItem, subIdx) =>
            subItem.type === "divider" ? (
              <li key={subIdx}>
                <hr className="dropdown-divider" />
              </li>
            ) : (
              <li key={subIdx}>
                <button
                  type="button"
                  className={`dropdown-item${subItem.variant === "danger" ? " text-danger" : subItem.variant === "success" ? " text-success" : ""}`}
                  onClick={() => {
                    close();
                    subItem.onClick();
                  }}
                >
                  {subItem.label}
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

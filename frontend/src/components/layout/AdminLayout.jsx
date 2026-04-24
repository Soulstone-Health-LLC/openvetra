import { useState, useEffect, useRef } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth.js";
import * as personsApi from "../../api/persons.js";

const useClock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
};

const SidebarClock = ({ collapsed = false }) => {
  const now = useClock();
  const date = now.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const time = now.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  if (collapsed) {
    return (
      <div
        className="mt-3 pt-3 d-flex justify-content-center"
        style={{ borderTop: "1px solid rgba(255,255,255,0.12)" }}
        title={`${date}, ${time}`}
        aria-label={`Current date and time: ${date}, ${time}`}
        aria-live="off"
      >
        <i
          className="bi bi-clock text-white"
          aria-hidden="true"
          style={{ fontSize: "1rem" }}
        />
      </div>
    );
  }

  return (
    <div
      className="mt-3 pt-3"
      style={{ borderTop: "1px solid rgba(255,255,255,0.12)" }}
      aria-label={`Current date and time: ${date}, ${time}`}
      aria-live="off"
    >
      <div className="px-2">
        <div
          className="text-white fw-semibold"
          style={{
            fontSize: "1rem",
            letterSpacing: "0.03em",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {time}
        </div>
        <div
          style={{
            fontSize: "0.72rem",
            color: "rgba(255,255,255,0.55)",
            marginTop: "0.1rem",
          }}
        >
          {date}
        </div>
      </div>
    </div>
  );
};

const SIDEBAR_STORAGE_KEY = "ov_sidebar_collapsed";

const useSidebarCollapsed = () => {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // storage unavailable
      }
      return next;
    });
  };

  return [collapsed, toggle];
};

const STAFF_ROLES = ["admin", "staff"];
const ADMIN_ONLY = ["admin"];

const NavGroup = ({ label, children, first = false, collapsed = false }) => (
  <li
    className="mb-2"
    style={
      first
        ? undefined
        : {
            borderTop: "1px solid rgba(255,255,255,0.08)",
            paddingTop: "0.75rem",
          }
    }
  >
    {!collapsed && (
      <small
        className="text-uppercase fw-semibold ps-2"
        style={{
          color: "rgba(255,255,255,0.65)",
          letterSpacing: "0.08em",
          fontSize: "0.68rem",
        }}
      >
        {label}
      </small>
    )}
    <ul className="nav flex-column mt-1">{children}</ul>
  </li>
);

const SideNavLink = ({
  to,
  icon,
  children,
  offcanvasId,
  collapsed = false,
  end = false,
  sub = false,
}) => (
  <li className="nav-item">
    <NavLink
      to={to}
      end={end}
      title={collapsed && typeof children === "string" ? children : undefined}
      data-bs-dismiss={offcanvasId ? "offcanvas" : undefined}
      className={({ isActive }) =>
        `nav-link sidebar-link py-1 rounded d-flex align-items-center ${
          collapsed ? "justify-content-center px-0" : sub ? "ps-3 pe-2" : "px-2"
        } ${isActive ? "active fw-semibold text-white" : ""}`
      }
      style={({ isActive }) =>
        isActive
          ? undefined
          : { color: "rgba(255,255,255,0.8)", fontWeight: 400 }
      }
    >
      {icon && (
        <i
          className={`bi bi-${icon}${collapsed ? "" : " me-2"}`}
          aria-hidden="true"
          style={{
            width: "1.1rem",
            display: "inline-block",
            textAlign: "center",
            flexShrink: 0,
          }}
        />
      )}
      {!collapsed && children}
    </NavLink>
  </li>
);

const Sidebar = ({ offcanvasId, collapsed = false, onToggleCollapse }) => {
  const { user } = useAuth();
  const isAdmin = user?.app_role === "admin";

  return (
    <nav aria-label="Main navigation" className="d-flex flex-column h-100">
      <ul className="nav flex-column gap-1 flex-grow-1">
        <NavGroup label="Overview" first collapsed={collapsed}>
          <SideNavLink
            to="/admin/dashboard"
            icon="speedometer2"
            offcanvasId={offcanvasId}
            collapsed={collapsed}
          >
            Dashboard
          </SideNavLink>
        </NavGroup>

        <NavGroup label="Clinical" collapsed={collapsed}>
          <SideNavLink
            to="/admin/patients"
            icon="heart-pulse"
            offcanvasId={offcanvasId}
            collapsed={collapsed}
          >
            Patients
          </SideNavLink>
          <SideNavLink
            to="/admin/appointments"
            icon="calendar3"
            offcanvasId={offcanvasId}
            collapsed={collapsed}
          >
            Appointments
          </SideNavLink>
          <SideNavLink
            to="/admin/visits"
            icon="clipboard2-pulse"
            offcanvasId={offcanvasId}
            collapsed={collapsed}
          >
            Visits
          </SideNavLink>
        </NavGroup>

        <NavGroup label="Billing" collapsed={collapsed}>
          <SideNavLink
            to="/admin/ledger"
            icon="journal-text"
            offcanvasId={offcanvasId}
            collapsed={collapsed}
            end
          >
            Ledger
          </SideNavLink>
          <SideNavLink
            to="/admin/ledger/unposted"
            icon="clock"
            offcanvasId={offcanvasId}
            collapsed={collapsed}
            sub
          >
            Unposted Charges
          </SideNavLink>
          <SideNavLink
            to="/admin/ledger/charges"
            icon="receipt"
            offcanvasId={offcanvasId}
            collapsed={collapsed}
            sub
          >
            Posted Charges
          </SideNavLink>
          <SideNavLink
            to="/admin/ledger/payments"
            icon="cash-stack"
            offcanvasId={offcanvasId}
            collapsed={collapsed}
            sub
          >
            Payments
          </SideNavLink>
        </NavGroup>

        {isAdmin && (
          <NavGroup label="Management" collapsed={collapsed}>
            <SideNavLink
              to="/admin/clients"
              icon="person-vcard"
              offcanvasId={offcanvasId}
              collapsed={collapsed}
            >
              Clients
            </SideNavLink>
            <SideNavLink
              to="/admin/settings"
              icon="gear"
              offcanvasId={offcanvasId}
              collapsed={collapsed}
            >
              Settings
            </SideNavLink>
            <SideNavLink
              to="/admin/users"
              icon="people"
              offcanvasId={offcanvasId}
              collapsed={collapsed}
            >
              Users
            </SideNavLink>
            <SideNavLink
              to="/admin/locations"
              icon="geo-alt"
              offcanvasId={offcanvasId}
              collapsed={collapsed}
            >
              Locations
            </SideNavLink>
            <SideNavLink
              to="/admin/codes"
              icon="card-list"
              offcanvasId={offcanvasId}
              collapsed={collapsed}
            >
              Code Catalog
            </SideNavLink>
          </NavGroup>
        )}

        <NavGroup label="Insights" collapsed={collapsed}>
          <SideNavLink
            to="/admin/reports"
            icon="bar-chart-line"
            offcanvasId={offcanvasId}
            collapsed={collapsed}
          >
            Reports
          </SideNavLink>
        </NavGroup>
      </ul>

      {/* ── Date / time footer ── */}
      <SidebarClock collapsed={collapsed} />

      {/* ── Collapse toggle ── */}
      {onToggleCollapse && (
        <div
          className="mt-2 pt-2 d-flex"
          style={{
            borderTop: "1px solid rgba(255,255,255,0.08)",
            justifyContent: collapsed ? "center" : "flex-start",
          }}
        >
          <button
            type="button"
            className="btn btn-sm btn-link text-decoration-none d-flex align-items-center gap-2 p-1"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            style={{ color: "rgba(255,255,255,0.6)" }}
          >
            <i
              className={`bi bi-chevron-${collapsed ? "right" : "left"}`}
              aria-hidden="true"
              style={{ fontSize: "0.85rem" }}
            />
            {!collapsed && (
              <span style={{ fontSize: "0.75rem" }}>Collapse</span>
            )}
          </button>
        </div>
      )}
    </nav>
  );
};

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [sidebarCollapsed, toggleSidebar] = useSidebarCollapsed();
  const [navAvatarUrl, setNavAvatarUrl] = useState(null);
  const [navDisplayName, setNavDisplayName] = useState(null);
  const dropdownRef = useRef(null);

  // Derive "First L." from a person object
  const buildDisplayName = (p) => {
    if (!p?.first_name) return null;
    const lastInitial = p.last_name ? ` ${p.last_name[0].toUpperCase()}.` : "";
    return `${p.first_name}${lastInitial}`;
  };

  // Fetch profile once on mount (or when user changes)
  useEffect(() => {
    if (!user) return;
    personsApi
      .getOwnProfile()
      .then((res) => {
        setNavAvatarUrl(res.data.avatar_url ?? null);
        setNavDisplayName(buildDisplayName(res.data));
      })
      .catch(() => {});
  }, [user]);

  // Keep in sync when ProfilePage uploads/removes an avatar or saves profile
  useEffect(() => {
    const onAvatar = (e) => setNavAvatarUrl(e.detail.avatar_url ?? null);
    const onProfile = (e) => setNavDisplayName(buildDisplayName(e.detail));
    window.addEventListener("ov:avatarChanged", onAvatar);
    window.addEventListener("ov:profileChanged", onProfile);
    return () => {
      window.removeEventListener("ov:avatarChanged", onAvatar);
      window.removeEventListener("ov:profileChanged", onProfile);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  // Close the dropdown when clicking outside of it
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [dropdownOpen]);

  return (
    <>
      {/* Skip link for keyboard / screen-reader users */}
      <a href="#main-content" className="skip-link visually-hidden-focusable">
        Skip to main content
      </a>

      {/* ── Top navbar ── */}
      <header
        className="navbar navbar-expand-md navbar-dark sticky-top shadow-sm"
        style={{
          background: "linear-gradient(90deg, #2a2a45 0%, #3d3d6b 100%)",
          borderBottom: "1px solid #6259ca",
        }}
      >
        <div className="container-fluid">
          {/* Mobile: hamburger toggle */}
          <button
            className="navbar-toggler me-2 d-md-none"
            type="button"
            data-bs-toggle="offcanvas"
            data-bs-target="#adminSidebar"
            aria-controls="adminSidebar"
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon" />
          </button>

          <NavLink to="/admin/dashboard" className="navbar-brand py-0">
            <img
              src="/logo-horizontal-white.svg"
              alt="OpenVetra"
              height="36"
              style={{ display: "block" }}
            />
          </NavLink>

          {/* User identity dropdown */}
          <div className="ms-auto dropdown" ref={dropdownRef}>
            <button
              type="button"
              className="btn btn-link text-decoration-none d-flex align-items-center gap-2 py-1 px-2 rounded"
              onClick={() => setDropdownOpen((o) => !o)}
              aria-expanded={dropdownOpen}
              aria-label="User actions"
              style={{ color: "inherit" }}
            >
              <div
                className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 overflow-hidden"
                style={{
                  width: 34,
                  height: 34,
                  background: navAvatarUrl
                    ? "transparent"
                    : "rgba(98,89,202,0.45)",
                }}
                aria-hidden="true"
              >
                {navAvatarUrl ? (
                  <img
                    src={navAvatarUrl}
                    alt=""
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <i
                    className="bi bi-person-fill text-white"
                    style={{ fontSize: "0.9rem" }}
                  />
                )}
              </div>
              <div
                className="d-none d-sm-block text-start"
                style={{ lineHeight: 1.25 }}
              >
                <div
                  className="text-white fw-semibold"
                  style={{
                    fontSize: "0.78rem",
                    maxWidth: 160,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {navDisplayName ?? user?.email}
                </div>
              </div>
            </button>
            <ul
              className={`dropdown-menu dropdown-menu-end dropdown-menu-light${dropdownOpen ? " show" : ""}`}
              style={{ top: "100%", right: 0, left: "auto" }}
            >
              <li>
                <NavLink
                  className="dropdown-item"
                  to="/admin/profile"
                  onClick={() => setDropdownOpen(false)}
                >
                  My Profile
                </NavLink>
              </li>
              <li>
                <hr className="dropdown-divider" />
              </li>
              <li>
                <button
                  type="button"
                  className="dropdown-item text-danger"
                  onClick={() => {
                    setDropdownOpen(false);
                    handleLogout();
                  }}
                >
                  Sign out
                </button>
              </li>
            </ul>
          </div>
        </div>
      </header>

      <div
        className="d-flex"
        style={{
          flex: "1 1 0",
          minHeight: 0,
          "--sidebar-width": sidebarCollapsed ? "64px" : "220px",
        }}
      >
        {/* ── Desktop sidebar ── */}
        <aside
          className="d-none d-md-flex flex-column border-end p-3"
          style={{
            width: sidebarCollapsed ? "64px" : "220px",
            minWidth: sidebarCollapsed ? "64px" : "220px",
            background: "#2a2a45",
            transition: "width 0.2s ease, min-width 0.2s ease",
            overflow: "hidden",
          }}
        >
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebar}
          />
        </aside>

        {/* ── Mobile offcanvas sidebar ── */}
        <div
          className="offcanvas offcanvas-start"
          tabIndex="-1"
          id="adminSidebar"
          aria-labelledby="adminSidebarLabel"
          style={{
            background: "#2a2a45",
          }}
        >
          <div
            className="offcanvas-header"
            style={{ borderBottom: "1px solid rgba(98,89,202,0.4)" }}
          >
            <h5 className="offcanvas-title text-white" id="adminSidebarLabel">
              OpenVetra
            </h5>
            <button
              type="button"
              className="btn-close btn-close-white"
              data-bs-dismiss="offcanvas"
              aria-label="Close"
            />
          </div>
          <div className="offcanvas-body">
            <Sidebar offcanvasId="adminSidebar" />
          </div>
        </div>

        {/* ── Page content ── */}
        <main
          id="main-content"
          className="flex-grow-1 p-3 p-md-4 panel-light"
          style={{
            overflowY: "auto",
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Outlet />
        </main>
      </div>
    </>
  );
};

export default AdminLayout;

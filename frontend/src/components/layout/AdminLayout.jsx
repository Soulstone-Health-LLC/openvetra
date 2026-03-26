import { useState, useEffect, useRef } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth.js";

const useClock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
};

const SidebarClock = () => {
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

const STAFF_ROLES = ["admin", "staff"];
const ADMIN_ONLY = ["admin"];

const NavGroup = ({ label, children, first = false }) => (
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
    <ul className="nav flex-column mt-1">{children}</ul>
  </li>
);

const SideNavLink = ({ to, icon, children, offcanvasId }) => (
  <li className="nav-item">
    <NavLink
      to={to}
      data-bs-dismiss={offcanvasId ? "offcanvas" : undefined}
      className={({ isActive }) =>
        `nav-link sidebar-link py-1 px-2 rounded ${isActive ? "active fw-semibold text-white" : ""}`
      }
      style={({ isActive }) =>
        isActive
          ? undefined
          : { color: "rgba(255,255,255,0.8)", fontWeight: 400 }
      }
    >
      {icon && (
        <i
          className={`bi bi-${icon} me-2`}
          aria-hidden="true"
          style={{
            width: "1.1rem",
            display: "inline-block",
            textAlign: "center",
          }}
        />
      )}
      {children}
    </NavLink>
  </li>
);

const Sidebar = ({ offcanvasId }) => {
  const { user } = useAuth();
  const isAdmin = user?.app_role === "admin";

  return (
    <nav aria-label="Main navigation" className="d-flex flex-column h-100">
      <ul className="nav flex-column gap-1 flex-grow-1">
        <NavGroup label="Overview" first>
          <SideNavLink
            to="/admin/dashboard"
            icon="speedometer2"
            offcanvasId={offcanvasId}
          >
            Dashboard
          </SideNavLink>
        </NavGroup>

        <NavGroup label="Clinical">
          <SideNavLink
            to="/admin/patients"
            icon="heart-pulse"
            offcanvasId={offcanvasId}
          >
            Patients
          </SideNavLink>
          <SideNavLink
            to="/admin/appointments"
            icon="calendar3"
            offcanvasId={offcanvasId}
          >
            Appointments
          </SideNavLink>
          <SideNavLink
            to="/admin/visits"
            icon="clipboard2-pulse"
            offcanvasId={offcanvasId}
          >
            Visits
          </SideNavLink>
          <SideNavLink
            to="/admin/vaccinations"
            icon="shield-plus"
            offcanvasId={offcanvasId}
          >
            Vaccinations
          </SideNavLink>
          <SideNavLink
            to="/admin/prescriptions"
            icon="capsule"
            offcanvasId={offcanvasId}
          >
            Prescriptions
          </SideNavLink>
          <SideNavLink
            to="/admin/diagnoses"
            icon="search"
            offcanvasId={offcanvasId}
          >
            Diagnoses
          </SideNavLink>
          <SideNavLink
            to="/admin/lab-results"
            icon="flask"
            offcanvasId={offcanvasId}
          >
            Lab Results
          </SideNavLink>
        </NavGroup>

        <NavGroup label="Billing">
          <SideNavLink
            to="/admin/services"
            icon="bag"
            offcanvasId={offcanvasId}
          >
            Services
          </SideNavLink>
          <SideNavLink
            to="/admin/payments"
            icon="credit-card"
            offcanvasId={offcanvasId}
          >
            Payments
          </SideNavLink>
          <SideNavLink
            to="/admin/documents"
            icon="file-earmark-text"
            offcanvasId={offcanvasId}
          >
            Documents
          </SideNavLink>
        </NavGroup>

        {isAdmin && (
          <NavGroup label="Management">
            <SideNavLink
              to="/admin/users"
              icon="people"
              offcanvasId={offcanvasId}
            >
              Users
            </SideNavLink>
            <SideNavLink
              to="/admin/locations"
              icon="geo-alt"
              offcanvasId={offcanvasId}
            >
              Locations
            </SideNavLink>
            <SideNavLink
              to="/admin/codes"
              icon="card-list"
              offcanvasId={offcanvasId}
            >
              Code Catalog
            </SideNavLink>
            <SideNavLink
              to="/admin/clients"
              icon="person-vcard"
              offcanvasId={offcanvasId}
            >
              Clients
            </SideNavLink>
          </NavGroup>
        )}

        <NavGroup label="Insights">
          <SideNavLink
            to="/admin/reports"
            icon="bar-chart-line"
            offcanvasId={offcanvasId}
          >
            Reports
          </SideNavLink>
        </NavGroup>

        {isAdmin && (
          <NavGroup label="Practice">
            <SideNavLink
              to="/admin/settings"
              icon="gear"
              offcanvasId={offcanvasId}
            >
              Settings
            </SideNavLink>
          </NavGroup>
        )}
      </ul>

      {/* ── Date / time footer ── */}
      <SidebarClock />
    </nav>
  );
};

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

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
                className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                style={{
                  width: 34,
                  height: 34,
                  background: "rgba(98,89,202,0.45)",
                }}
                aria-hidden="true"
              >
                <i
                  className="bi bi-person-fill text-white"
                  style={{ fontSize: "0.9rem" }}
                />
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
                  {user?.email}
                </div>
                <div
                  style={{
                    fontSize: "0.68rem",
                    color: "rgba(255,255,255,0.55)",
                    textTransform: "capitalize",
                  }}
                >
                  {user?.staff_role ?? (user?.app_role === "pet_owner" ? "Pet Owner" : user?.app_role ?? "")}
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

      <div className="d-flex" style={{ flex: "1 1 0", minHeight: 0 }}>
        {/* ── Desktop sidebar ── */}
        <aside
          className="d-none d-md-flex flex-column border-end p-3"
          style={{
            width: "220px",
            minWidth: "220px",
            background: "#2a2a45",
          }}
        >
          <Sidebar />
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
          style={{ overflowY: "auto", minHeight: 0, display: "flex", flexDirection: "column" }}
        >
          <Outlet />
        </main>
      </div>
    </>
  );
};

export default AdminLayout;

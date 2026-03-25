import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth.js";

const STAFF_ROLES = [
  "admin",
  "super user",
  "veterinarian",
  "vet tech",
  "receptionist",
];
const ADMIN_ONLY = ["admin", "super user"];

const NavGroup = ({ label, children }) => (
  <li className="mb-2">
    <small className="text-uppercase text-muted fw-semibold ps-2">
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
        `nav-link py-1 px-2 rounded ${isActive ? "active fw-semibold" : "text-body-secondary"}`
      }
    >
      {icon && <i className={`bi bi-${icon} me-2`} aria-hidden="true" />}
      {children}
    </NavLink>
  </li>
);

const Sidebar = ({ offcanvasId }) => {
  const { user } = useAuth();
  const isAdmin = ADMIN_ONLY.includes(user?.user_role);

  return (
    <nav aria-label="Main navigation">
      <ul className="nav flex-column gap-1">
        <NavGroup label="Overview">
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
    </nav>
  );
};

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <>
      {/* Skip link for keyboard / screen-reader users */}
      <a href="#main-content" className="skip-link visually-hidden-focusable">
        Skip to main content
      </a>

      {/* ── Top navbar ── */}
      <header className="navbar navbar-expand-md navbar-dark bg-primary sticky-top shadow-sm">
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

          <NavLink to="/admin/dashboard" className="navbar-brand fw-bold">
            OpenVetra
          </NavLink>

          {/* User dropdown */}
          <div className="ms-auto dropdown">
            <button
              className="btn btn-link text-white text-decoration-none dropdown-toggle d-flex align-items-center gap-2"
              type="button"
              data-bs-toggle="dropdown"
              aria-expanded="false"
            >
              <i className="bi bi-person-circle" aria-hidden="true" />
              <span className="d-none d-sm-inline">{user?.email}</span>
            </button>
            <ul className="dropdown-menu dropdown-menu-end">
              <li>
                <NavLink className="dropdown-item" to="/admin/profile">
                  My Profile
                </NavLink>
              </li>
              <li>
                <hr className="dropdown-divider" />
              </li>
              <li>
                <button className="dropdown-item" onClick={handleLogout}>
                  Sign out
                </button>
              </li>
            </ul>
          </div>
        </div>
      </header>

      <div className="d-flex" style={{ minHeight: "calc(100vh - 56px)" }}>
        {/* ── Desktop sidebar ── */}
        <aside
          className="d-none d-md-flex flex-column bg-white border-end p-3"
          style={{ width: "220px", minWidth: "220px" }}
        >
          <Sidebar />
        </aside>

        {/* ── Mobile offcanvas sidebar ── */}
        <div
          className="offcanvas offcanvas-start"
          tabIndex="-1"
          id="adminSidebar"
          aria-labelledby="adminSidebarLabel"
        >
          <div className="offcanvas-header border-bottom">
            <h5 className="offcanvas-title" id="adminSidebarLabel">
              OpenVetra
            </h5>
            <button
              type="button"
              className="btn-close"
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
          className="flex-grow-1 p-3 p-md-4 overflow-auto"
        >
          <Outlet />
        </main>
      </div>
    </>
  );
};

export default AdminLayout;

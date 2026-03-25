import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth.js";

const PortalLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="d-flex flex-column min-vh-100">
      {/* ── Top navbar ── */}
      <header className="navbar navbar-expand-sm navbar-light bg-white border-bottom shadow-sm sticky-top">
        <div className="container">
          <NavLink to="/portal" className="navbar-brand py-0">
            <img
              src="/logo-horizontal.svg"
              alt="OpenVetra"
              height="36"
              style={{ display: "block" }}
            />
          </NavLink>

          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#portalNav"
            aria-controls="portalNav"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon" />
          </button>

          <div className="collapse navbar-collapse" id="portalNav">
            <ul className="navbar-nav me-auto mb-2 mb-sm-0">
              <li className="nav-item">
                <NavLink
                  to="/portal/pets"
                  className={({ isActive }) =>
                    `nav-link${isActive ? " active fw-semibold" : ""}`
                  }
                >
                  My Pets
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/portal/appointments"
                  className={({ isActive }) =>
                    `nav-link${isActive ? " active fw-semibold" : ""}`
                  }
                >
                  Appointments
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/portal/vaccinations"
                  className={({ isActive }) =>
                    `nav-link${isActive ? " active fw-semibold" : ""}`
                  }
                >
                  Vaccinations
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/portal/visits"
                  className={({ isActive }) =>
                    `nav-link${isActive ? " active fw-semibold" : ""}`
                  }
                >
                  Visit Summaries
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/portal/prescriptions"
                  className={({ isActive }) =>
                    `nav-link${isActive ? " active fw-semibold" : ""}`
                  }
                >
                  Prescriptions
                </NavLink>
              </li>
            </ul>

            <div className="dropdown">
              <button
                className="btn btn-link text-decoration-none text-body dropdown-toggle"
                type="button"
                data-bs-toggle="dropdown"
                aria-expanded="false"
              >
                <i className="bi bi-person-circle me-1" aria-hidden="true" />
                {user?.email}
              </button>
              <ul className="dropdown-menu dropdown-menu-end">
                <li>
                  <button className="dropdown-item" onClick={handleLogout}>
                    Sign out
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </header>

      {/* ── Page content ── */}
      <main className="flex-grow-1">
        <div className="container py-4">
          <Outlet />
        </div>
      </main>

      <footer className="border-top bg-light py-3 text-center text-muted small">
        &copy; {new Date().getFullYear()} OpenVetra
      </footer>
    </div>
  );
};

export default PortalLayout;

import { useState, useEffect, useRef } from "react";
import {
  NavLink,
  Link,
  Outlet,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { useAuth } from "../../hooks/useAuth.js";
import * as portalApi from "../../api/portal.js";

const PortalLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [navOpen, setNavOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [displayName, setDisplayName] = useState(null);
  const userRef = useRef(null);

  // Fetch client profile for display name
  useEffect(() => {
    if (!user) return;
    portalApi
      .getClientProfile()
      .then((res) => {
        const c = res.data;
        if (c?.first_name) {
          setDisplayName(`${c.first_name} ${c.last_name}`.trim());
        }
      })
      .catch(() => {});
  }, [user]);

  // Close user dropdown when clicking outside
  useEffect(() => {
    if (!userOpen) return;
    const handle = (e) => {
      if (userRef.current && !userRef.current.contains(e.target))
        setUserOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [userOpen]);

  // Close nav and user dropdown on navigation
  useEffect(() => {
    setNavOpen(false);
    setUserOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate("/portal/login");
  };

  return (
    <div className="d-flex flex-column" style={{ flex: "1 1 0", minHeight: 0 }}>
      {/* Fix 2 — skip link (WCAG 2.4.1) */}
      <a href="#portal-main" className="skip-link visually-hidden-focusable">
        Skip to main content
      </a>

      {/* ── Top navbar ── */}
      <header
        className="navbar navbar-expand-md navbar-dark sticky-top shadow-sm"
        style={{
          background: "linear-gradient(90deg, #2a2a45 0%, #3d3d6b 100%)",
          borderBottom: "1px solid #6259ca",
          /* Fix 1 — white hover/active on dark bg (WCAG 1.4.3: #6259ca on #2a2a45 = 2.5:1 ❌) */
          "--bs-navbar-hover-color": "rgba(255,255,255,0.85)",
          "--bs-navbar-active-color": "#ffffff",
        }}
      >
        <div className="container">
          <NavLink to="/portal" className="navbar-brand py-0">
            <img
              src="/logo-horizontal-white.svg"
              alt="OpenVetra"
              height="36"
              style={{ display: "block" }}
            />
          </NavLink>

          {/* Fix 3 — React-controlled aria-expanded (WCAG 4.1.2) */}
          <button
            className="navbar-toggler"
            type="button"
            aria-controls="portalNav"
            aria-expanded={navOpen}
            aria-label="Toggle navigation"
            onClick={() => setNavOpen((o) => !o)}
          >
            <span className="navbar-toggler-icon" />
          </button>

          <div
            className={`collapse navbar-collapse${navOpen ? " show" : ""}`}
            id="portalNav"
          >
            <ul className="navbar-nav mx-auto mb-2 mb-md-0">
              {/* My Pets */}
              <li className="nav-item">
                <NavLink
                  to="/portal/pets"
                  className={({ isActive }) =>
                    `nav-link${isActive ? " active fw-semibold" : ""}`
                  }
                >
                  <i className="bi bi-heart-pulse me-1" aria-hidden="true" />
                  My Pets
                </NavLink>
              </li>

              {/* Billing */}
              <li className="nav-item">
                <NavLink
                  to="/portal/billing"
                  className={({ isActive }) =>
                    `nav-link${isActive ? " active fw-semibold" : ""}`
                  }
                >
                  <i className="bi bi-receipt me-1" aria-hidden="true" />
                  Billing
                </NavLink>
              </li>
            </ul>

            {/* User menu */}
            <div className="dropdown" ref={userRef}>
              <button
                type="button"
                className="btn btn-link text-white text-decoration-none dropdown-toggle d-flex align-items-center gap-2 py-1 px-2 rounded"
                onClick={() => setUserOpen((o) => !o)}
                aria-expanded={userOpen}
                aria-controls="portalUserMenu"
                aria-label="User actions"
                style={{ color: "inherit" }}
              >
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                  style={{
                    width: 32,
                    height: 32,
                    background: "rgba(98,89,202,0.45)",
                  }}
                  aria-hidden="true"
                >
                  <i
                    className="bi bi-person-fill text-white"
                    style={{ fontSize: "0.9rem" }}
                  />
                </div>
                <span
                  className="d-none d-sm-inline text-white fw-semibold text-truncate"
                  style={{ fontSize: "0.78rem", maxWidth: "14rem" }}
                >
                  {displayName ?? user?.email}
                </span>
              </button>
              <ul
                id="portalUserMenu"
                className={`dropdown-menu dropdown-menu-end dropdown-menu-light${userOpen ? " show" : ""}`}
                style={{ top: "100%", right: 0, left: "auto" }}
              >
                <li>
                  <Link
                    to="/portal/profile"
                    className="dropdown-item"
                    onClick={() => setUserOpen(false)}
                  >
                    <i
                      className="bi bi-person-circle me-2"
                      aria-hidden="true"
                    />
                    My Profile
                  </Link>
                </li>
                <li>
                  <hr className="dropdown-divider" />
                </li>
                <li>
                  <button
                    type="button"
                    className="dropdown-item text-danger"
                    onClick={() => {
                      setUserOpen(false);
                      handleLogout();
                    }}
                  >
                    <i
                      className="bi bi-box-arrow-right me-2"
                      aria-hidden="true"
                    />
                    Sign out
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </header>

      {/* ── Page content ── */}
      <main
        id="portal-main"
        className="flex-grow-1 panel-light"
        style={{ overflowY: "auto", minHeight: 0 }}
      >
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

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../../hooks/useAuth.js";

const PortalLoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [branding, setBranding] = useState({
    practice_name: "Patient Portal",
    logo_url: null,
  });

  useEffect(() => {
    axios
      .get("/api/v1/practice-settings/public")
      .then((res) =>
        setBranding({
          practice_name: res.data.practice_name || "Patient Portal",
          logo_url: res.data.logo_url || null,
        }),
      )
      .catch(() => {
        // fall back to defaults — branding state unchanged
      });
  }, []);

  useEffect(() => {
    document.title = `${branding.practice_name} — Patient Portal`;
  }, [branding.practice_name]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const user = await login(form.email, form.password);
      navigate(user.app_role === "pet_owner" ? "/portal" : "/admin/dashboard", {
        replace: true,
      });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Login failed. Please check your email and password.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="row g-0 min-vh-100">
      {/* Left column — practice branding */}
      <div
        className="col-12 col-md-6 d-flex align-items-center justify-content-center"
        style={{ background: "#1e1e38" }}
        aria-hidden="true"
      >
        <div className="text-white text-center p-5">
          {branding.logo_url && (
            <img
              src={branding.logo_url}
              alt={branding.practice_name}
              style={{ width: 180, maxWidth: "60%", marginBottom: "1.5rem" }}
            />
          )}
          <h1 className="display-5 fw-bold">{branding.practice_name}</h1>
          <p className="lead mt-2" style={{ color: "var(--ov-secondary)" }}>
            Patient Portal
          </p>
        </div>
      </div>

      {/* Right column — login form */}
      <div className="col-12 col-md-6 d-flex align-items-center justify-content-center panel-light">
        <div className="w-100 px-4 px-sm-5" style={{ maxWidth: 480 }}>
          <h2 className="mb-4">Log in</h2>

          {error && (
            <div
              className="alert alert-danger"
              role="alert"
              aria-live="assertive"
              aria-atomic="true"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label htmlFor="email" className="form-label fw-semibold">
                Email address
              </label>
              <input
                id="email"
                type="email"
                className="form-control form-control-lg"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                autoComplete="email"
                required
                aria-required="true"
              />
            </div>

            <div className="mb-4">
              <label htmlFor="password" className="form-label fw-semibold">
                Password
              </label>
              <input
                id="password"
                type="password"
                className="form-control form-control-lg"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="current-password"
                required
                aria-required="true"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg w-100"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? "Logging in…" : "Log in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PortalLoginPage;

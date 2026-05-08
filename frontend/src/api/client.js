import axios from "axios";

const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true, // include httpOnly JWT cookie automatically
  headers: { "Content-Type": "application/json" },
});

// Redirect to the appropriate login page on 401 (expired or missing session)
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("user");
      const isPortal = window.location.pathname.startsWith("/portal");
      const loginPath = isPortal ? "/portal/login" : "/login";
      if (window.location.pathname !== loginPath) {
        window.location.href = loginPath;
      }
    }
    return Promise.reject(err);
  },
);

export default api;

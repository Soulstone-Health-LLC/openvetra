import axios from "axios";

const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true, // include httpOnly JWT cookie automatically
  headers: { "Content-Type": "application/json" },
});

// Redirect to login on 401 (expired or missing session)
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("user");
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  },
);

export default api;

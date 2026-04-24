import api from "./client.js";

export const getStats = (tz) => api.get("/dashboard/stats", { params: { tz } });

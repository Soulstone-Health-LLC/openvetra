import api from "./client.js";

export const getStats = () => api.get("/dashboard/stats");

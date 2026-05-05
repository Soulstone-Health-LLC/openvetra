import api from "./client.js";

export const getAll = (params) => api.get("/visits", { params });
export const getById = (id) => api.get(`/visits/${id}`);
export const create = (data) => api.post("/visits", data);
export const update = (id, data) => api.put(`/visits/${id}`, data);
export const signOff = (id) => api.put(`/visits/${id}/sign-off`);
export const reopen = (id) => api.put(`/visits/${id}/reopen`);
export const getVisitSummaryPDF = (id) =>
  api.get(`/visits/${id}/pdf`, { responseType: "blob" });

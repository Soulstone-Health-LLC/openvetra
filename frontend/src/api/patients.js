import api from "./client.js";

export const getAll = (params) => api.get("/patients", { params });
export const getById = (id) => api.get(`/patients/${id}`);
export const getByClient = (clientId) =>
  api.get(`/patients/client/${clientId}`);
export const create = (data) => api.post("/patients", data);
export const update = (id, data) => api.put(`/patients/${id}`, data);
export const markDeceased = (id, data) =>
  api.put(`/patients/${id}/deceased`, data);
export const getTimeline = (id) => api.get(`/patients/${id}/timeline`);

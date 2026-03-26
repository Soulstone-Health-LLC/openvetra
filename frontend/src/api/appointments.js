import api from "./client.js";

export const getAll = (params) => api.get("/appointments", { params });
export const getById = (id) => api.get(`/appointments/${id}`);
export const getByPatient = (patientId) => api.get(`/appointments/patient/${patientId}`);
export const create = (data) => api.post("/appointments", data);
export const update = (id, data) => api.put(`/appointments/${id}`, data);
export const updateStatus = (id, status) =>
  api.put(`/appointments/${id}/status`, { status });
export const remove = (id) => api.delete(`/appointments/${id}`);

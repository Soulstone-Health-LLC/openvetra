import api from "./client.js";

export const getAll = (params) => api.get("/prescriptions", { params });
export const getById = (id) => api.get(`/prescriptions/${id}`);
export const getByPatient = (patientId) =>
  api.get(`/prescriptions/patient/${patientId}`);
export const getByVisit = (visitId) =>
  api.get(`/prescriptions/visit/${visitId}`);
export const create = (data) => api.post("/prescriptions", data);
export const update = (id, data) => api.put(`/prescriptions/${id}`, data);
export const updateStatus = (id, status) =>
  api.put(`/prescriptions/${id}/status`, { status });
export const post = (id) => api.put(`/prescriptions/${id}/post`);
export const unpost = (id) => api.put(`/prescriptions/${id}/unpost`);
export const remove = (id) => api.delete(`/prescriptions/${id}`);

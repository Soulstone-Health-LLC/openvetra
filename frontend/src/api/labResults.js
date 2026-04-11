import api from "./client.js";

export const getAll = (params) => api.get("/lab-results", { params });
export const getById = (id) => api.get(`/lab-results/${id}`);
export const create = (data) => api.post("/lab-results", data);
export const update = (id, data) => api.put(`/lab-results/${id}`, data);
export const getByPatient = (patientId) =>
  api.get(`/lab-results/patient/${patientId}`);
export const getByVisit = (visitId) => api.get(`/lab-results/visit/${visitId}`);
export const post = (id) => api.put(`/lab-results/${id}/post`);
export const unpost = (id) => api.put(`/lab-results/${id}/unpost`);
export const remove = (id) => api.delete(`/lab-results/${id}`);

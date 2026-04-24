import api from "./client.js";

export const getAll = (params) => api.get("/lab-orders", { params });
export const getById = (id) => api.get(`/lab-orders/${id}`);
export const create = (data) => api.post("/lab-orders", data);
export const update = (id, data) => api.put(`/lab-orders/${id}`, data);
export const getByPatient = (patientId) =>
  api.get(`/lab-orders/patient/${patientId}`);
export const getByVisit = (visitId) => api.get(`/lab-orders/visit/${visitId}`);
export const post = (id) => api.put(`/lab-orders/${id}/post`);
export const unpost = (id) => api.put(`/lab-orders/${id}/unpost`);
export const remove = (id) => api.delete(`/lab-orders/${id}`);

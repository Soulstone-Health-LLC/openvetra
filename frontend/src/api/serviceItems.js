import api from "./client.js";

export const getAll = (params) => api.get("/services", { params });
export const getById = (id) => api.get(`/services/${id}`);
export const getByPatient = (patientId) =>
  api.get(`/services/patient/${patientId}`);
export const getByClient = (clientId) =>
  api.get(`/services/client/${clientId}`);
export const getByVisit = (visitId) => api.get(`/services/visit/${visitId}`);
export const create = (data) => api.post("/services", data);
export const update = (id, data) => api.put(`/services/${id}`, data);
export const remove = (id) => api.delete(`/services/${id}`);

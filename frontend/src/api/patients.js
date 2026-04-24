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
export const uploadPhoto = (id, formData) =>
  api.post(`/patients/${id}/photo`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
export const clearPhoto = (id) => api.delete(`/patients/${id}/photo`);

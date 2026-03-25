import api from "./client.js";

export const getAll = (params) => api.get("/documents", { params });
export const getById = (id) => api.get(`/documents/${id}`);
export const getByPatient = (patientId, params) =>
  api.get(`/documents/patient/${patientId}`, { params });
export const getByClient = (clientId, params) =>
  api.get(`/documents/client/${clientId}`, { params });

// data must be a FormData instance with "file" field + metadata fields
export const upload = (formData) =>
  api.post("/documents", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const update = (id, data) => api.put(`/documents/${id}`, data);
export const remove = (id) => api.delete(`/documents/${id}`);

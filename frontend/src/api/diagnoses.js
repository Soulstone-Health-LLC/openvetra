import api from "./client.js";

export const getAll = (params) => api.get("/diagnoses", { params });
export const getById = (id) => api.get(`/diagnoses/${id}`);
export const create = (data) => api.post("/diagnoses", data);
export const update = (id, data) => api.put(`/diagnoses/${id}`, data);
export const getByPatient = (patientId) =>
  api.get(`/diagnoses/patient/${patientId}`);
export const getByVisit = (visitId) => api.get(`/diagnoses/visit/${visitId}`);

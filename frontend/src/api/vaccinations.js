import api from "./client.js";

export const getAll = (params) => api.get("/vaccinations", { params });
export const getDashboard = () => api.get("/vaccinations/dashboard");
export const getById = (id) => api.get(`/vaccinations/${id}`);
export const getByPatient = (patientId) =>
  api.get(`/vaccinations/patient/${patientId}`);
export const getByVisit = (visitId) =>
  api.get(`/vaccinations/visit/${visitId}`);
export const create = (data) => api.post("/vaccinations", data);
export const update = (id, data) => api.put(`/vaccinations/${id}`, data);
export const remove = (id) => api.delete(`/vaccinations/${id}`);
export const post = (id) => api.put(`/vaccinations/${id}/post`);
export const unpost = (id) => api.put(`/vaccinations/${id}/unpost`);

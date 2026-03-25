import api from "./client.js";

export const getAll = (params) => api.get("/prescriptions", { params });
export const getById = (id) => api.get(`/prescriptions/${id}`);
export const create = (data) => api.post("/prescriptions", data);
export const update = (id, data) => api.put(`/prescriptions/${id}`, data);
export const remove = (id) => api.delete(`/prescriptions/${id}`);

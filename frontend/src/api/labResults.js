import api from "./client.js";

export const getAll = (params) => api.get("/lab-results", { params });
export const getById = (id) => api.get(`/lab-results/${id}`);
export const create = (data) => api.post("/lab-results", data);
export const update = (id, data) => api.put(`/lab-results/${id}`, data);
export const remove = (id) => api.delete(`/lab-results/${id}`);

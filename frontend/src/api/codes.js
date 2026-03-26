import api from "./client.js";

// as_of — ISO date or "all" (default: today)
export const getAll = (params) => api.get("/codes", { params });
export const getById = (id) => api.get(`/codes/${id}`);
export const create = (data) => api.post("/codes", data);
export const update = (id, data) => api.put(`/codes/${id}`, data);
export const deactivate = (id) => api.put(`/codes/${id}/deactivate`);
export const activate = (id) => api.put(`/codes/${id}/activate`);
export const remove = (id) => api.delete(`/codes/${id}`);

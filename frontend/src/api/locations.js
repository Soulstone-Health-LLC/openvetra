import api from "./client.js";

export const getAll = (params) => api.get("/locations", { params });
export const getById = (id) => api.get(`/locations/${id}`);
export const create = (data) => api.post("/locations", data);
export const update = (id, data) => api.put(`/locations/${id}`, data);
export const deactivate = (id) => api.put(`/locations/${id}/deactivate`);
export const activate = (id) => api.put(`/locations/${id}/activate`);

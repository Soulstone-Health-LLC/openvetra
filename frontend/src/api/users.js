import api from "./client.js";

export const getAll = (params) => api.get("/users", { params });
export const getById = (id) => api.get(`/users/${id}`);
export const create = (data) => api.post("/users", data);
export const update = (id, data) => api.put(`/users/${id}`, data);
export const deactivate = (id) => api.put(`/users/${id}/deactivate`);
export const activate = (id) => api.put(`/users/${id}/activate`);
export const adminResetPassword = (id, data) =>
  api.put(`/users/${id}/password`, data);

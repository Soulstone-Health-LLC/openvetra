import api from "./client.js";

export const getAll = (params) => api.get("/clients", { params });
export const getById = (id) => api.get(`/clients/${id}`);
export const create = (data) => api.post("/clients", data);
export const update = (id, data) => api.put(`/clients/${id}`, data);
export const deactivate = (id) => api.put(`/clients/${id}/deactivate`);
export const activate = (id) => api.put(`/clients/${id}/activate`);
export const invitePortal = (id) => api.post(`/clients/${id}/invite-portal`);
export const createPortalAccount = (id, data) =>
  api.post(`/clients/${id}/create-portal-account`, data);
export const revokePortalAccount = (id) =>
  api.delete(`/clients/${id}/portal-account`);

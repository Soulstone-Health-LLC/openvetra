import api from "./client.js";

export const getAll = (params) => api.get("/payments", { params });
export const getById = (id) => api.get(`/payments/${id}`);
export const create = (data) => api.post("/payments", data);
export const update = (id, data) => api.put(`/payments/${id}`, data);
export const remove = (id) => api.delete(`/payments/${id}`);
export const voidPayment = (id, data) => api.put(`/payments/${id}/void`, data);
export const getUnallocated = (params) =>
  api.get("/payments/unallocated", { params });

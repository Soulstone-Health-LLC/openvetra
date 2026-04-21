import api from "./client.js";

export const getAll = (params) => api.get("/allocations", { params });
export const getById = (id) => api.get(`/allocations/${id}`);
export const create = (data) => api.post("/allocations", data);
export const remove = (id) => api.delete(`/allocations/${id}`);
export const autoAllocate = (params) => api.post("/allocations/auto", params);
export const autoAllocateByPayment = (params) =>
  api.post("/allocations/auto-by-payment", params);
export const getByPayment = (paymentId) =>
  api.get(`/allocations/payment/${paymentId}`);

import api from "./client.js";

export const getAll = (params) => api.get("/persons", { params });
export const getById = (id) => api.get(`/persons/${id}`);
export const create = (data) => api.post("/persons", data);
export const createForUser = (userId, data) => api.post(`/persons/for-user/${userId}`, data);
export const update = (id, data) => api.put(`/persons/${id}`, data);
export const getByUser = (userId) => api.get(`/persons/user/${userId}`);

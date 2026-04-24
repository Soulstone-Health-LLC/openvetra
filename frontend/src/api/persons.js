import api from "./client.js";

export const getAll = (params) => api.get("/persons", { params });
export const getById = (id) => api.get(`/persons/${id}`);
export const create = (data) => api.post("/persons", data);
export const createForUser = (userId, data) =>
  api.post(`/persons/for-user/${userId}`, data);
export const update = (id, data) => api.put(`/persons/${id}`, data);
export const getByUser = (userId) => api.get(`/persons/user/${userId}`);
export const getOwnProfile = () => api.get("/persons/profile");
export const updateOwnProfile = (data) => api.put("/persons/profile", data);
export const uploadAvatar = (formData) =>
  api.post("/persons/profile/avatar", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
export const clearAvatar = () => api.delete("/persons/profile/avatar");

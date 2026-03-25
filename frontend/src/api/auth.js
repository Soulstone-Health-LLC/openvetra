import api from "./client.js";

export const login = (credentials) => api.post("/users/auth", credentials);
export const logout = () => api.delete("/users/auth");
export const getProfile = () => api.get("/users/profile");
export const updatePassword = (data) => api.put("/users/auth/password", data);

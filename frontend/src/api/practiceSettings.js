import api from "./client.js";

export const get = () => api.get("/practice-settings");
export const update = (data) => api.put("/practice-settings", data);

export const clearLogo = () => api.delete("/practice-settings/logo");

export const uploadLogo = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return api.post("/practice-settings/logo", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

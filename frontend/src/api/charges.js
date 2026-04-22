import api from "./client.js";

export const getCharges = (params) => api.get("/charges", { params });
export const getChargeById = (id) => api.get(`/charges/${id}`);
export const getChargesByClient = (clientId) =>
  api.get(`/charges/client/${clientId}`);
export const getChargesByPatient = (patientId) =>
  api.get(`/charges/patient/${patientId}`);
export const getChargesByVisit = (visitId) =>
  api.get(`/charges/visit/${visitId}`);
export const correctCharge = (id, data) =>
  api.patch(`/charges/${id}/correct`, data);
export const getUnposted = (params) => api.get("/charges/unposted", { params });
export const postAll = (params) =>
  api.post("/charges/post-all", {}, { params });

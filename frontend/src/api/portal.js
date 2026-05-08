import api from "./client.js";

export const getClientProfile = () => api.get("/portal/client");
export const updateClientProfile = (data) => api.patch("/portal/client", data);
export const getPatients = () => api.get("/portal/patients");
export const getPatientById = (id) => api.get(`/portal/patients/${id}`);
export const getAppointments = (patientId) =>
  api.get(`/portal/patients/${patientId}/appointments`);
export const getVaccinations = (patientId) =>
  api.get(`/portal/patients/${patientId}/vaccinations`);
export const getVisits = (patientId) =>
  api.get(`/portal/patients/${patientId}/visits`);
export const getVisitSummaryPDF = (patientId, visitId) =>
  api.get(`/portal/patients/${patientId}/visits/${visitId}/pdf`, {
    responseType: "blob",
  });
export const getPrescriptions = (patientId) =>
  api.get(`/portal/patients/${patientId}/prescriptions`);
export const getLabOrders = (patientId) =>
  api.get(`/portal/patients/${patientId}/lab-orders`);
export const getServiceItems = (patientId) =>
  api.get(`/portal/patients/${patientId}/services`);
export const getDiagnoses = (patientId) =>
  api.get(`/portal/patients/${patientId}/diagnoses`);
export const getStatement = (params) =>
  api.get("/portal/statement", { params });

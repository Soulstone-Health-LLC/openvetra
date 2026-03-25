import api from "./client.js";

export const getPatients = () => api.get("/portal/patients");
export const getPatientById = (id) => api.get(`/portal/patients/${id}`);
export const getAppointments = (patientId) =>
  api.get(`/portal/patients/${patientId}/appointments`);
export const getVaccinations = (patientId) =>
  api.get(`/portal/patients/${patientId}/vaccinations`);
export const getVisits = (patientId) =>
  api.get(`/portal/patients/${patientId}/visits`);
export const getPrescriptions = (patientId) =>
  api.get(`/portal/patients/${patientId}/prescriptions`);

import api from "./client.js";

export const getAuditLog = (params) =>
  api.get("/reports/audit-log", { params });
export const getAppointments = (params) =>
  api.get("/reports/appointments", { params });
export const getVaccinationsDue = (params) =>
  api.get("/reports/vaccinations-due", { params });
export const getPatientActivity = (params) =>
  api.get("/reports/patient-activity", { params });
export const getServicesRendered = (params) =>
  api.get("/reports/services-rendered", { params });
export const getRevenueSummary = (params) =>
  api.get("/reports/revenue-summary", { params });
export const getTopDiagnoses = (params) =>
  api.get("/reports/top-diagnoses", { params });

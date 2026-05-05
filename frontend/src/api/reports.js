import api from "./client.js";

export const getAuditLog = (params) =>
  api.get("/reports/audit-log", { params });
export const getAppointments = (params) =>
  api.get("/reports/appointments", { params });
export const getVaccinationsDue = (params) =>
  api.get("/reports/vaccinations-due", { params });
export const getPrescriptionsDue = (params) =>
  api.get("/reports/prescriptions-due", { params });
export const getPatientActivity = (params) =>
  api.get("/reports/patient-activity", { params });
export const getServicesRendered = (params) =>
  api.get("/reports/services-rendered", { params });
export const getVaccinationsRendered = (params) =>
  api.get("/reports/vaccinations-rendered", { params });
export const getPrescriptionsRendered = (params) =>
  api.get("/reports/prescriptions-rendered", { params });
export const getLabOrdersRendered = (params) =>
  api.get("/reports/lab-orders-rendered", { params });
export const getRevenueSummary = (params) =>
  api.get("/reports/revenue-summary", { params });
export const getTopDiagnoses = (params) =>
  api.get("/reports/top-diagnoses", { params });
export const getUnpostedCharges = (params) =>
  api.get("/reports/unposted-charges", { params });
export const getOutstandingCharges = (params) =>
  api.get("/reports/outstanding-charges", { params });
export const getPaymentsReport = (params) =>
  api.get("/reports/payments", { params });

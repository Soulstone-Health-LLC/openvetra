import api from "./client.js";

export const getClientStatement = (clientId) =>
  api.get(`/invoices/client/${clientId}`);

// Returns a PDF blob — caller must handle responseType: 'blob'
export const getClientStatementPDF = (clientId) =>
  api.get(`/invoices/client/${clientId}/pdf`, { responseType: "blob" });

export const getPatientStatement = (patientId) =>
  api.get(`/invoices/patient/${patientId}`);

export const getPatientStatementPDF = (patientId) =>
  api.get(`/invoices/patient/${patientId}/pdf`, { responseType: "blob" });

export const getDashboard = () => api.get("/invoices/dashboard");
export const getBalances = () => api.get("/invoices/balances");
export const getLedgerSummary = () => api.get("/invoices/ledger-summary");

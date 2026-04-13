import api from "./client.js";

export const getClientStatement = (clientId, params = {}) =>
  api.get(`/invoices/client/${clientId}`, { params });

// Returns a PDF blob — caller must handle responseType: 'blob'
export const getClientStatementPDF = (clientId, params = {}) =>
  api.get(`/invoices/client/${clientId}/pdf`, { responseType: "blob", params });

export const getPatientStatement = (patientId, params = {}) =>
  api.get(`/invoices/patient/${patientId}`, { params });

export const getPatientStatementPDF = (patientId, params = {}) =>
  api.get(`/invoices/patient/${patientId}/pdf`, {
    responseType: "blob",
    params,
  });

export const getDashboard = () => api.get("/invoices/dashboard");
export const getBalances = () => api.get("/invoices/balances");
export const getLedgerSummary = () => api.get("/invoices/ledger-summary");

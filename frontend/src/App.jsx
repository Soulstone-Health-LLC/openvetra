import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";

import { AuthProvider } from "./context/AuthContext.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

// Layouts
import AuthLayout from "./components/layout/AuthLayout.jsx";
import AdminLayout from "./components/layout/AdminLayout.jsx";
import PortalLayout from "./components/layout/PortalLayout.jsx";

// Auth
import LoginPage from "./pages/auth/LoginPage.jsx";

// Admin — general
import DashboardPage from "./pages/admin/DashboardPage.jsx";
import ProfilePage from "./pages/admin/ProfilePage.jsx";

// Admin — management
import UsersPage from "./pages/admin/users/UsersPage.jsx";
import UserFormPage from "./pages/admin/users/UserFormPage.jsx";
import LocationsPage from "./pages/admin/locations/LocationsPage.jsx";
import LocationFormPage from "./pages/admin/locations/LocationFormPage.jsx";
import CodeCatalogPage from "./pages/admin/codes/CodeCatalogPage.jsx";
import CodeCatalogFormPage from "./pages/admin/codes/CodeCatalogFormPage.jsx";
import ClientsPage from "./pages/admin/clients/ClientsPage.jsx";
import ClientDetailPage from "./pages/admin/clients/ClientDetailPage.jsx";
import ClientFormPage from "./pages/admin/clients/ClientFormPage.jsx";

// Admin — clinical
import PatientsPage from "./pages/admin/patients/PatientsPage.jsx";
import PatientDetailPage from "./pages/admin/patients/PatientDetailPage.jsx";
import PatientFormPage from "./pages/admin/patients/PatientFormPage.jsx";
import AppointmentsPage from "./pages/admin/appointments/AppointmentsPage.jsx";
import AppointmentFormPage from "./pages/admin/appointments/AppointmentFormPage.jsx";
import VisitsPage from "./pages/admin/visits/VisitsPage.jsx";
import VisitFormPage from "./pages/admin/visits/VisitFormPage.jsx";
import VaccinationsPage from "./pages/admin/vaccinations/VaccinationsPage.jsx";
import VaccinationFormPage from "./pages/admin/vaccinations/VaccinationFormPage.jsx";
import PrescriptionsPage from "./pages/admin/prescriptions/PrescriptionsPage.jsx";
import PrescriptionFormPage from "./pages/admin/prescriptions/PrescriptionFormPage.jsx";
import DiagnosesPage from "./pages/admin/diagnoses/DiagnosesPage.jsx";
import DiagnosisFormPage from "./pages/admin/diagnoses/DiagnosisFormPage.jsx";
import LabResultsPage from "./pages/admin/lab-results/LabResultsPage.jsx";
import LabResultFormPage from "./pages/admin/lab-results/LabResultFormPage.jsx";

// Admin — billing
import ServiceItemsPage from "./pages/admin/services/ServiceItemsPage.jsx";
import ServiceItemFormPage from "./pages/admin/services/ServiceItemFormPage.jsx";
import PaymentsPage from "./pages/admin/payments/PaymentsPage.jsx";
import PaymentFormPage from "./pages/admin/payments/PaymentFormPage.jsx";
import DocumentsPage from "./pages/admin/documents/DocumentsPage.jsx";
import DocumentUploadPage from "./pages/admin/documents/DocumentUploadPage.jsx";

// Admin — insights & settings
import ReportsPage from "./pages/admin/reports/ReportsPage.jsx";
import PracticeSettingsPage from "./pages/admin/settings/PracticeSettingsPage.jsx";

// Pet owner portal
import MyPetsPage from "./pages/portal/MyPetsPage.jsx";
import PetHealthSummaryPage from "./pages/portal/PetHealthSummaryPage.jsx";
import AppointmentHistoryPage from "./pages/portal/AppointmentHistoryPage.jsx";
import VaccinationHistoryPage from "./pages/portal/VaccinationHistoryPage.jsx";
import VisitSummariesPage from "./pages/portal/VisitSummariesPage.jsx";
import ActivePrescriptionsPage from "./pages/portal/ActivePrescriptionsPage.jsx";

// Misc
import NotFoundPage from "./pages/NotFoundPage.jsx";

const STAFF_ROLES = ["admin", "staff"];

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Root redirect — ProtectedRoute will redirect to /login if not authed */}
          <Route
            path="/"
            element={<Navigate to="/admin/dashboard" replace />}
          />

          {/* ── Authentication ── */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>

          {/* ── Admin interface ── */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={STAFF_ROLES}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />

            {/* Overview */}
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />

            {/* Management (admin-visible in sidebar, but routes accessible to all staff) */}
            <Route path="users" element={<UsersPage />} />
            <Route path="users/new" element={<UserFormPage />} />
            <Route path="users/:id" element={<UserFormPage />} />
            <Route path="locations" element={<LocationsPage />} />
            <Route path="locations/new" element={<LocationFormPage />} />
            <Route path="locations/:id" element={<LocationFormPage />} />
            <Route path="codes" element={<CodeCatalogPage />} />
            <Route path="codes/new" element={<CodeCatalogFormPage />} />
            <Route path="codes/:id" element={<CodeCatalogFormPage />} />
            <Route path="clients" element={<ClientsPage />} />
            <Route path="clients/new" element={<ClientFormPage />} />
            <Route path="clients/:id" element={<ClientDetailPage />} />
            <Route path="clients/:id/edit" element={<ClientFormPage />} />

            {/* Clinical */}
            <Route path="patients" element={<PatientsPage />} />
            <Route path="patients/new" element={<PatientFormPage />} />
            <Route path="patients/:id" element={<PatientDetailPage />} />
            <Route path="patients/:id/edit" element={<PatientFormPage />} />
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="appointments/new" element={<AppointmentFormPage />} />
            <Route path="appointments/:id" element={<AppointmentFormPage />} />
            <Route path="visits" element={<VisitsPage />} />
            <Route path="visits/new" element={<VisitFormPage />} />
            <Route path="visits/:id" element={<VisitFormPage />} />
            <Route path="vaccinations" element={<VaccinationsPage />} />
            <Route path="vaccinations/new" element={<VaccinationFormPage />} />
            <Route path="vaccinations/:id" element={<VaccinationFormPage />} />
            <Route path="prescriptions" element={<PrescriptionsPage />} />
            <Route
              path="prescriptions/new"
              element={<PrescriptionFormPage />}
            />
            <Route
              path="prescriptions/:id"
              element={<PrescriptionFormPage />}
            />
            <Route path="diagnoses" element={<DiagnosesPage />} />
            <Route path="diagnoses/new" element={<DiagnosisFormPage />} />
            <Route path="diagnoses/:id" element={<DiagnosisFormPage />} />
            <Route path="lab-results" element={<LabResultsPage />} />
            <Route path="lab-results/new" element={<LabResultFormPage />} />
            <Route path="lab-results/:id" element={<LabResultFormPage />} />

            {/* Billing */}
            <Route path="services" element={<ServiceItemsPage />} />
            <Route path="services/new" element={<ServiceItemFormPage />} />
            <Route path="services/:id" element={<ServiceItemFormPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="payments/new" element={<PaymentFormPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="documents/upload" element={<DocumentUploadPage />} />

            {/* Insights & settings */}
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<PracticeSettingsPage />} />
          </Route>

          {/* ── Pet owner portal ── */}
          <Route
            path="/portal"
            element={
              <ProtectedRoute roles={["pet_owner"]}>
                <PortalLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/portal/pets" replace />} />
            <Route path="pets" element={<MyPetsPage />} />
            <Route path="pets/:id" element={<PetHealthSummaryPage />} />
            <Route path="appointments" element={<AppointmentHistoryPage />} />
            <Route path="vaccinations" element={<VaccinationHistoryPage />} />
            <Route path="visits" element={<VisitSummariesPage />} />
            <Route path="prescriptions" element={<ActivePrescriptionsPage />} />
          </Route>

          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>

      <ToastContainer
        position="top-right"
        autoClose={4000}
        hideProgressBar={false}
      />
    </AuthProvider>
  );
}

export default App;

import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";
import LoadingSpinner from "./common/LoadingSpinner.jsx";

/**
 * Wraps a route element and enforces authentication + optional role check.
 *
 * Props:
 *   children  – the element to render when access is permitted
 *   roles     – optional string[] of allowed app_role or staff_role values; omit to allow any authenticated user
 */
const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();

  if (loading) return <LoadingSpinner />;

  if (!user) return <Navigate to="/login" replace />;

  if (roles && !roles.some((r) => r === user.app_role || r === user.staff_role)) {
    // Send pet owners to the portal; everyone else to admin
    return (
      <Navigate
        to={user.app_role === "pet_owner" ? "/portal" : "/admin/dashboard"}
        replace
      />
    );
  }

  return children;
};

export default ProtectedRoute;

import { Outlet } from "react-router-dom";

/**
 * Full-screen wrapper for auth pages (login, etc.).
 * Pages are responsible for their own internal layout.
 */
const AuthLayout = () => <Outlet />;

export default AuthLayout;

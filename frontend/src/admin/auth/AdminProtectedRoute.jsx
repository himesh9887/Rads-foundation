import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import Loader from "../../components/ui/Loader";
import { useAdminAuth } from "./AdminAuthContext";
import { isLocalAdminDevelopment } from "./localDevelopment";

export default function AdminProtectedRoute() {
  const { status, refresh, admin } = useAdminAuth();
  const location = useLocation();

  useEffect(() => {
    if (!isLocalAdminDevelopment && status === "unknown") refresh().catch(() => {});
  }, [status, refresh]);
  // Local development has an explicit backend-only bypass. Do not let a
  // database password-change flag turn every local sidebar navigation into a
  // redirect to Profile. Production continues to require a valid session.
  if (isLocalAdminDevelopment) return <Outlet />;
  if (status === "unknown" || status === "loading") return <Loader fullScreen label="Verifying secure admin session" />;
  if (status !== "authenticated") return <Navigate to="/admin/login" replace state={{ from: `${location.pathname}${location.search}`, reason: "signin" }} />;
  if (admin?.passwordChangeRequired && location.pathname !== "/admin/profile") return <Navigate to="/admin/profile" replace />;
  return <Outlet />;
}

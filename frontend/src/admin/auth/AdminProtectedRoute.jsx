import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import Loader from "../../components/ui/Loader";
import { useAdminAuth } from "./AdminAuthContext";

export default function AdminProtectedRoute() {
  const { status, refresh, admin } = useAdminAuth();
  const location = useLocation();

  useEffect(() => {
    if (status === "unknown") refresh().catch(() => {});
  }, [status, refresh]);

  if (status === "unknown" || status === "loading") {
    return <Loader fullScreen label="Verifying secure admin session" />;
  }
  if (status !== "authenticated") {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: `${location.pathname}${location.search}`, reason: "signin" }}
      />
    );
  }
  if (admin?.passwordChangeRequired && location.pathname !== "/admin/profile") {
    return <Navigate to="/admin/profile" replace state={{ from: `${location.pathname}${location.search}`, reason: "password_change_required" }} />;
  }
  return <Outlet />;
}

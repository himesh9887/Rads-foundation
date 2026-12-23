import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { adminApi } from "../../services/adminApi";

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [status, setStatus] = useState("unknown");
  const [admin, setAdmin] = useState(null);

  const refresh = useCallback(async () => {
    setStatus("loading");
    try {
      const result = await adminApi.me();
      setAdmin(result.admin);
      setStatus("authenticated");
      return result.admin;
    } catch (error) {
      setAdmin(null);
      setStatus("anonymous");
      if (error.status === 401) return null;
      throw error;
    }
  }, []);

  const markAuthenticated = useCallback((result) => {
    setAdmin(result.admin);
    setStatus("authenticated");
  }, []);
  const clear = useCallback(() => {
    adminApi.clearCsrf();
    setAdmin(null);
    setStatus("anonymous");
  }, []);
  const value = useMemo(() => ({ status, admin, refresh, markAuthenticated, clear }), [status, admin, refresh, markAuthenticated, clear]);
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error("useAdminAuth must be used within AdminAuthProvider.");
  return context;
}

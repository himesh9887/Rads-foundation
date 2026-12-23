import { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldAlert } from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import AdminBrand from "./components/AdminBrand";
import { useAdminAuth } from "./auth/AdminAuthContext";
import { adminApi } from "../services/adminApi";

const safeDestination = (value) =>
  typeof value === "string" && value.startsWith("/admin") && !value.startsWith("//")
    ? value
    : "/admin/dashboard";

export default function AdminLogin() {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { status, refresh, markAuthenticated } = useAdminAuth();
  const destination = safeDestination(location.state?.from);

  useEffect(() => {
    if (status === "unknown" && location.state?.reason !== "logout") {
      refresh().catch(() => {});
    }
  }, [status, location.state?.reason, refresh]);

  if (status === "authenticated") {
    return <Navigate to={destination} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!loginId.trim() || !password) {
      setError("Enter your admin email and password.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const result = await adminApi.login(loginId.trim(), password);
      markAuthenticated(result);
      setPassword("");
      navigate(destination, { replace: true });
    } catch (loginError) {
      setError(loginError.message || "The sign-in service is unavailable. Please try again shortly.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-offwhite lg:grid-cols-[1.1fr_0.9fr]">
      <section className="hidden bg-navy-900 p-10 lg:flex lg:flex-col">
        <AdminBrand />
        <div className="my-auto max-w-md">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-400">RADS Foundation</p>
          <h1 className="mt-4 font-display text-5xl font-extrabold leading-tight text-white">
            A calm, clear home for foundation operations.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-navy-200">
            Secure access is verified by the server before administration content is shown.
          </p>
        </div>
        <p className="text-xs text-navy-400">
          Secure session authentication · Credentials are never stored in the browser
        </p>
      </section>

      <section className="flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <AdminBrand dark />
          </div>
          <div className="rounded-3xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
              <LockKeyhole size={22} />
            </span>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
              Secure admin access
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold">Welcome back</h1>

            {location.state?.reason === "logout" && (
              <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
                You have been logged out successfully.
              </p>
            )}
            {location.state?.reason === "expired" && (
              <p role="status" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                Your session expired. Please sign in again.
              </p>
            )}

            <form className="mt-7 space-y-5" onSubmit={handleSubmit} noValidate>
              <label className="block text-sm font-bold text-navy-700">
                Admin email
                <input
                  type="email"
                  value={loginId}
                  onChange={(event) => { setLoginId(event.target.value); setError(""); }}
                  autoComplete="email"
                  placeholder="Enter admin email"
                  className="mt-2 min-h-12 w-full rounded-xl border bg-white px-4 text-sm outline-none focus:border-orange-500"
                />
              </label>

              <label className="block text-sm font-bold text-navy-700">
                Password
                <span className="relative mt-2 block">
                  <input
                    value={password}
                    onChange={(event) => { setPassword(event.target.value); setError(""); }}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter password"
                    className="min-h-12 w-full rounded-xl border bg-white px-4 pr-12 text-sm outline-none focus:border-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-navy-500"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>

              {error && (
                <p role="alert" className="flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  <ShieldAlert size={18} className="shrink-0" />
                  <span>{error}</span>
                </p>
              )}

              <button
                disabled={submitting}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-bold text-white shadow-soft transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? "Signing in…" : "Sign in securely"}
                <ArrowRight size={18} />
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}

import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { KeyRound, UserRound } from "lucide-react";
import { adminApi } from "../services/adminApi";
import { useAdminAuth } from "./auth/AdminAuthContext";
import { PageHeader } from "./components/AdminUI";

export default function AdminProfile() {
  const { admin, markAuthenticated } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [profile] = useState({ email: admin?.loginId || "" });
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [notice, setNotice] = useState("");

  async function changePassword(event) {
    event.preventDefault();
    if (!passwords.current || !passwords.next || passwords.next !== passwords.confirm) {
      setNotice("Enter your current password and matching new passwords.");
      return;
    }
    try {
      const mustChangeInitialPassword = admin?.passwordChangeRequired;
      const result = await adminApi.changePassword(passwords.current, passwords.next);
      markAuthenticated(result);
      setPasswords({ current: "", next: "", confirm: "" });
      if (mustChangeInitialPassword) {
        navigate(location.state?.from?.startsWith("/admin/") ? location.state.from : "/admin/dashboard", { replace: true });
      } else {
        setNotice("Password changed successfully.");
      }
    } catch (error) {
      setNotice(error.message || "Password could not be changed.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="My profile" description="Account credentials are managed securely by the backend." />
      {admin?.passwordChangeRequired && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
          You must change the initial password before continuing.
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-navy-100 bg-navy-50 px-4 py-3 text-sm text-navy-700">
          {notice}
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-navy-100 bg-white p-5 shadow-soft sm:p-6">
          <div className="flex items-center gap-3">
            <UserRound size={21} />
            <div>
              <h2 className="font-extrabold">Admin details</h2>
              <p className="text-sm text-navy-500">Database-backed account</p>
            </div>
          </div>
          <label className="mt-6 block text-sm font-bold text-navy-700">
            Login ID
            <input
              value={profile.email}
              readOnly
              className="mt-2 min-h-12 w-full rounded-xl border px-4 text-sm outline-none"
            />
          </label>
        </section>
        <form onSubmit={changePassword} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-soft sm:p-6">
          <div className="flex items-center gap-3">
            <KeyRound size={21} />
            <div>
              <h2 className="font-extrabold">Change password</h2>
              <p className="text-sm text-navy-500">Minimum 12 characters.</p>
            </div>
          </div>
          {[
            ["current", "Current password"],
            ["next", "New password"],
            ["confirm", "Confirm new password"],
          ].map(([field, label]) => (
            <label key={field} className="mt-5 block text-sm font-bold text-navy-700">
              {label}
              <input
                type="password"
                autoComplete={field === "current" ? "current-password" : "new-password"}
                value={passwords[field]}
                onChange={(event) => setPasswords({ ...passwords, [field]: event.target.value })}
                className="mt-2 min-h-12 w-full rounded-xl border px-4 text-sm outline-none"
              />
            </label>
          ))}
          <button className="mt-5 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white">
            <KeyRound size={17} /> Change password
          </button>
        </form>
      </div>
    </div>
  );
}

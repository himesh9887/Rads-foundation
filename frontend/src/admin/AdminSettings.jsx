import { useEffect, useState } from "react";
import { adminApi } from "../services/adminApi";
import { CONTACT, FOUNDATION } from "../utils/constants";
import { PageHeader } from "./components/AdminUI";

export default function AdminSettings() {
  const [uploadConfig, setUploadConfig] = useState(null);

  useEffect(() => {
    adminApi.list("upload-config")
      .then((cfg) => setUploadConfig(cfg))
      .catch(() => setUploadConfig(null));
  }, []);

  const storageLabel =
    uploadConfig?.mode === "cloudinary"
      ? "Cloudinary CDN Connected"
      : uploadConfig?.mode === "local"
        ? "Built-in Database Media Storage Active"
        : "Checking storage status…";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & payments"
        description="Live organisation details and server integration status."
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-soft">
          <h2 className="text-lg font-extrabold text-navy-900">Organisation details</h2>
          <p className="mt-1 text-xs text-navy-400">Synced from website configuration</p>
          <div className="mt-5 space-y-4 text-sm">
            {[
              ["Organisation name", FOUNDATION.name],
              ["Contact email", CONTACT.email],
              ["Primary phone", CONTACT.phone],
              ["Secondary phone", CONTACT.secondaryPhone],
              ["Address", CONTACT.address],
              ["Office hours", CONTACT.officeHours],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-navy-100 bg-offwhite px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-wide text-navy-400">{label}</p>
                <p className="mt-1 font-semibold text-navy-800">{value}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-soft">
          <h2 className="text-lg font-extrabold text-navy-900">Server &amp; payment status</h2>
          <p className="mt-1 text-xs text-navy-400">Configured via secure server environment variables</p>
          <div className="mt-5 space-y-3 text-sm">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <p className="font-bold">Database</p>
              <p className="mt-0.5 text-xs">Neon PostgreSQL (Live)</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <p className="font-bold">Payment Gateway</p>
              <p className="mt-0.5 text-xs">Razorpay Checkout (Server-verified orders &amp; receipts)</p>
            </div>
            <div className="rounded-xl border border-navy-100 bg-navy-50 p-4 text-navy-900">
              <p className="font-bold">Media Storage</p>
              <p className="mt-0.5 text-xs">{storageLabel}</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

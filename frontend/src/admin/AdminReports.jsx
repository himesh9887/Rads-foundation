import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { adminApi } from "../services/adminApi";
import { EmptyState, PageHeader, StatusBadge } from "./components/AdminUI";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export default function AdminReports() {
  const [dashboard, setDashboard] = useState(null);
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    Promise.all([adminApi.list("dashboard"), adminApi.list("donations", { pageSize: 100 })])
      .then(([dashData, donData]) => {
        setDashboard(dashData);
        setItems(donData.items || []);
        setError("");
      })
      .catch((err) => setError(err.message || "Failed to load report data."))
      .finally(() => setLoading(false));
  }, []);

  const rows = useMemo(
    () => items.filter((x) => !status || x.status === status),
    [items, status]
  );

  const verifiedRupees = Math.round((dashboard?.verifiedDonationPaise || 0) / 100);
  const pendingRupees = Math.round((dashboard?.pendingDonationPaise || 0) / 100);
  const failedCount = items.filter((x) => x.status === "failed").length;
  const totalDonors = dashboard?.totalDonors ?? 0;

  const exportCsv = () => {
    const csvRows = [
      ["Donation ID", "Donor", "Status", "Amount (INR)", "Date"],
      ...rows.map((x) => [
        x.id,
        x.donor?.fullName || "Supporter",
        x.status,
        ((x.amountPaise || 0) / 100).toFixed(2),
        new Date(x.donationAt || x.createdAt).toLocaleDateString("en-IN"),
      ]),
    ]
      .map((row) => row.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csvRows], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "rads-donations-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & analytics"
        description="Live donation totals calculated from the RADS Foundation database."
        action={
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={exportCsv}
            className="rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            <Download size={16} className="mr-2 inline" /> Export CSV
          </button>
        }
      />

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Verified received", money.format(verifiedRupees)],
          ["Pending", money.format(pendingRupees)],
          ["Failed count", failedCount],
          ["Total donors", totalDonors],
        ].map(([label, value]) => (
          <article key={label} className="rounded-2xl border bg-white p-5 shadow-soft">
            <p className="text-sm text-navy-500">{label}</p>
            <p className="mt-2 text-2xl font-extrabold text-navy-900">{loading ? "…" : value}</p>
          </article>
        ))}
      </div>

      <section className="rounded-2xl border bg-white shadow-soft">
        <div className="flex justify-between border-b p-4">
          <h2 className="font-bold">Donation status report</h2>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border px-2 text-sm">
            <option value="">All</option>
            <option value="verified">Verified</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
        {loading ? (
          <p className="p-6 text-center text-sm text-navy-500">Loading report…</p>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No donations recorded yet" description="Report metrics will update automatically as live donations are received." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[600px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase text-navy-500">
                <tr>
                  <th className="px-5 py-3">Donor</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Payment ID</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.id} className="border-t">
                    <td className="px-5 py-4 font-bold text-navy-800">{x.donor?.fullName || "Supporter"}</td>
                    <td className="px-5 py-4">{money.format(Math.round((x.amountPaise || 0) / 100))}</td>
                    <td className="px-5 py-4"><StatusBadge status={x.status} /></td>
                    <td className="px-5 py-4 font-mono text-xs text-navy-500">{x.paymentReference || x.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

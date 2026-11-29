import { useEffect, useState } from "react";
import { ArrowUpRight, HeartHandshake, UsersRound, WalletCards, Images, Calendar, FileText, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

function StatCard({ label, value, detail, icon: Icon, tone }) {
  return (
    <article className="rounded-2xl border border-navy-100 bg-white p-5 shadow-soft">
      <div className="flex items-start justify-between">
        <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
          <Icon size={20} />
        </span>
      </div>
      <p className="mt-5 text-sm font-semibold text-navy-500">{label}</p>
      <p className="mt-1 font-display text-2xl font-extrabold text-navy-900">{value}</p>
      {detail && <p className="mt-1 text-xs text-navy-400">{detail}</p>}
    </article>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    adminApi.list("dashboard")
      .then((result) => setData(result))
      .catch((err) => setError(err.message || "Failed to load dashboard data."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-orange-200 border-t-orange-500" />
          <p className="mt-4 text-sm text-navy-500">Loading dashboard…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-100 bg-red-50 p-6">
        <p className="font-bold text-red-700">Dashboard Error</p>
        <p className="mt-1 text-sm text-red-600">{error}</p>
      </div>
    );
  }

  const verifiedRupees = data ? Math.round(data.verifiedDonationPaise / 100) : 0;
  const pendingRupees = data ? Math.round(data.pendingDonationPaise / 100) : 0;

  const stats = [
    { label: "Verified Donations", value: money.format(verifiedRupees), detail: `${money.format(pendingRupees)} pending`, icon: WalletCards, tone: "bg-orange-50 text-orange-600" },
    { label: "Total Donors", value: data?.totalDonors ?? 0, detail: "Registered donors", icon: UsersRound, tone: "bg-navy-50 text-navy-600" },
    { label: "Total Enquiries", value: data?.totalEnquiries ?? 0, detail: "Contact submissions", icon: MessageCircle, tone: "bg-emerald-50 text-emerald-600" },
    { label: "Published Events", value: data?.totalEvents ?? 0, detail: `${data?.totalPrograms ?? 0} programs`, icon: Calendar, tone: "bg-amber-50 text-amber-600" },
  ];

  const recentDonations = data?.recentDonations || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Live data from the RADS Foundation database."
        action={
          <Link to="/admin/donations" className="inline-flex items-center justify-center rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-navy-700">
            View donations <ArrowUpRight size={16} className="ml-1" />
          </Link>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => <StatCard key={stat.label} {...stat} />)}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.35fr_0.85fr]">
        <article className="rounded-2xl border border-navy-100 bg-white p-5 shadow-soft sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-extrabold">Gallery &amp; Content</h2>
              <p className="mt-1 text-sm text-navy-500">Published items in the database</p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {[
              { label: "Gallery Items", value: data?.totalGalleryItems ?? 0, icon: Images },
              { label: "Programs", value: data?.totalPrograms ?? 0, icon: HeartHandshake },
              { label: "Events", value: data?.totalEvents ?? 0, icon: Calendar },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-xl border border-navy-100 p-4 text-center">
                <Icon size={18} className="mx-auto text-navy-400" />
                <p className="mt-2 text-xl font-extrabold text-navy-900">{value}</p>
                <p className="text-xs text-navy-400">{label}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-2xl bg-navy-900 p-6 text-white shadow-card">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500">
            <HeartHandshake size={21} />
          </span>
          <h2 className="mt-6 text-xl font-extrabold text-white">Live Database Data</h2>
          <p className="mt-3 text-sm leading-relaxed text-navy-200">
            All dashboard metrics are fetched directly from the Neon PostgreSQL database.
            No mock data is displayed.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-navy-200">
            <li className="flex gap-2"><span className="text-orange-400">•</span> Real-time donation verification</li>
            <li className="flex gap-2"><span className="text-orange-400">•</span> Admin-authenticated data access</li>
            <li className="flex gap-2"><span className="text-orange-400">•</span> Filterable, exportable reports</li>
          </ul>
        </article>
      </section>

      {recentDonations.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-soft">
          <div className="flex items-center justify-between border-b border-navy-100 px-5 py-5 sm:px-6">
            <div>
              <h2 className="text-lg font-extrabold">Recent Donations</h2>
              <p className="mt-1 text-sm text-navy-500">Latest donation records</p>
            </div>
            <Link to="/admin/donations" className="text-sm font-bold text-orange-600 hover:text-orange-700">See all</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-[520px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
                <tr>
                  <th className="px-5 py-3 font-bold sm:px-6">Amount</th>
                  <th className="px-5 py-3 font-bold">Method</th>
                  <th className="px-5 py-3 font-bold">Date</th>
                  <th className="px-5 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentDonations.map((d) => (
                  <tr key={d.id} className="border-t border-navy-100">
                    <td className="px-5 py-4 font-bold text-navy-800 sm:px-6">
                      {money.format(Math.round(d.amountPaise / 100))}
                    </td>
                    <td className="px-5 py-4 text-navy-500 capitalize">{d.paymentMethod?.replace(/_/g, " ")}</td>
                    <td className="px-5 py-4 text-navy-500">{fmtDate(d.donationAt)}</td>
                    <td className="px-5 py-4"><StatusBadge status={d.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {recentDonations.length === 0 && !loading && (
        <section className="rounded-2xl border border-navy-100 bg-white p-8 text-center shadow-soft">
          <WalletCards size={32} className="mx-auto text-navy-200" />
          <h3 className="mt-3 font-bold text-navy-700">No donation records yet</h3>
          <p className="mt-1 text-sm text-navy-400">Use the Donations section to record contributions.</p>
          <Link to="/admin/donations" className="mt-4 inline-flex items-center rounded-xl bg-orange-500 px-4 py-2 text-sm font-bold text-white hover:bg-orange-600">
            Record a donation
          </Link>
        </section>
      )}
    </div>
  );
}

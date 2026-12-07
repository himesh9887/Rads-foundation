import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { adminApi } from "../services/adminApi";
import { EmptyState, PageHeader, StatusBadge } from "./components/AdminUI";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export default function AdminDonationDetails() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    adminApi.list(`donations/${id}`)
      .then((data) => setItem(data))
      .catch((err) => setError(err.message || "Donation not found."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="p-8 text-center text-sm text-navy-500">Loading donation details…</div>;
  if (error || !item) {
    return (
      <div className="space-y-4">
        <PageHeader title="Donation not found" />
        <EmptyState title={error || "Donation record does not exist"} description="Return to the donations list to inspect live records." />
        <Link className="inline-block font-bold text-orange-600 hover:text-orange-700" to="/admin/donations">← Back to donations</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 print:p-0">
      <PageHeader
        title="Donation detail"
        description="Live donation record from the RADS Foundation database."
        action={
          <button onClick={() => window.print()} className="rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white">
            Print summary
          </button>
        }
      />
      <section className="grid gap-4 rounded-2xl border bg-white p-6 shadow-soft sm:grid-cols-2">
        {[
          ["Donation ID", item.id],
          ["Donor", item.donor?.fullName || "Supporter"],
          ["Email", item.donor?.email || "—"],
          ["Mobile", item.donor?.mobile || "—"],
          ["Amount", money.format((item.amountPaise || 0) / 100)],
          ["Date", new Date(item.donationAt || item.createdAt).toLocaleString("en-IN")],
          ["Payment method", item.paymentMethod || "—"],
          ["Payment reference", item.paymentReference || "—"],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-xs font-bold uppercase text-navy-400">{label}</p>
            <p className="mt-1 break-all font-semibold text-navy-800">{value}</p>
          </div>
        ))}
        <div>
          <p className="text-xs font-bold uppercase text-navy-400">Payment status</p>
          <div className="mt-2"><StatusBadge status={item.status} /></div>
        </div>
      </section>
    </div>
  );
}

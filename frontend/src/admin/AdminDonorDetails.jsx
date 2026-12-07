import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { adminApi } from "../services/adminApi";
import { EmptyState, PageHeader, StatusBadge } from "./components/AdminUI";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export default function AdminDonorDetails() {
  const { id } = useParams();
  const [donor, setDonor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    adminApi.list(`donors/${id}`)
      .then((data) => setDonor(data))
      .catch((err) => setError(err.message || "Donor not found."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="p-8 text-center text-sm text-navy-500">Loading donor profile…</div>;
  if (error || !donor) {
    return (
      <div className="space-y-4">
        <PageHeader title="Donor not found" />
        <EmptyState title={error || "Donor record not found"} description="Return to donors to view registered supporters." />
        <Link className="inline-block font-bold text-orange-600 hover:text-orange-700" to="/admin/donors">← Back to donors</Link>
      </div>
    );
  }

  const history = Array.isArray(donor.donations) ? donor.donations : [];
  const totalAmount = history.filter((x) => x.status === "verified").reduce((sum, x) => sum + (x.amountPaise || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title={donor.fullName} description="Live donor profile from the database." />
      <section className="grid gap-4 rounded-2xl border bg-white p-6 shadow-soft sm:grid-cols-3">
        <div>
          <p className="text-xs uppercase text-navy-400">Verified total</p>
          <p className="text-2xl font-bold">{money.format(Math.round(totalAmount / 100))}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-navy-400">Donation count</p>
          <p className="text-2xl font-bold">{history.length}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-navy-400">Contact</p>
          <p className="font-semibold">{donor.email || "—"}<br />{donor.mobile || "—"}</p>
        </div>
      </section>
      <section className="rounded-2xl border bg-white p-5 shadow-soft">
        <h2 className="font-bold">Donation history</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-navy-500">No donations recorded for this donor yet.</p>
        ) : (
          history.map((x) => (
            <div key={x.id} className="mt-3 flex items-center justify-between rounded-xl border p-3 text-sm">
              <span>{money.format(Math.round((x.amountPaise || 0) / 100))} · {new Date(x.donationAt || x.createdAt).toLocaleDateString("en-IN")}</span>
              <StatusBadge status={x.status} />
            </div>
          ))
        )}
      </section>
    </div>
  );
}

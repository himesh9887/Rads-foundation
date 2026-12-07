import { useCallback, useEffect, useState } from "react";
import { Download, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, PageHeader, SearchField, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");

function downloadCsv(rows) {
  const headings = ["Donation ID", "Donor", "Email", "Mobile", "Amount (INR)", "Method", "Date", "Status", "Payment Reference"];
  const cells = rows.map((item) => [
    item.id,
    item.donor?.fullName || "Supporter",
    item.donor?.email || "",
    item.donor?.mobile || "",
    ((item.amountPaise || 0) / 100).toFixed(2),
    item.paymentMethod || "",
    fmtDate(item.donationAt || item.createdAt),
    item.status || "",
    item.paymentReference || "",
  ]);
  const escape = (value) => `"${String(value).replaceAll('"', '""')}"`;
  const csv = [headings, ...cells].map((row) => row.map(escape).join(",")).join("\n");
  const href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = "rads-donations.csv";
  anchor.click();
  URL.revokeObjectURL(href);
}

export default function AdminDonations() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.list("donations", { search: query, status, pageSize: 100 });
      setItems(result.items || []);
      setTotal(Number(result.total ?? result.items?.length ?? 0));
    } catch (err) {
      setError(err.message || "Failed to load donations.");
    } finally {
      setLoading(false);
    }
  }, [query, status]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Donations"
        description={`${total} donation record${total === 1 ? "" : "s"} in the database.`}
        action={
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => downloadCsv(items)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-orange-600 disabled:opacity-50"
          >
            <Download size={17} /> Export CSV
          </button>
        }
      />

      <section className="rounded-2xl border border-navy-100 bg-white p-4 shadow-soft sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchField value={query} onChange={setQuery} placeholder="Search donor, email, mobile or payment ID" />
          <label className="min-w-40">
            <span className="sr-only">Payment status</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="min-h-11 w-full rounded-xl border bg-white px-3 text-sm font-medium text-navy-700 outline-none focus:border-orange-500"
            >
              <option value="">All statuses</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
        </div>
      </section>

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-soft">
        {loading ? (
          <div className="p-8 text-center text-sm text-navy-500">Loading donations…</div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No donations yet"
              description="Live Razorpay donations and verified records will appear here once supporters contribute."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[950px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
                <tr>
                  {["Donor", "Contact", "Amount", "Method", "Date", "Status", "Payment Ref", "Details"].map((cell) => (
                    <th key={cell} className="px-5 py-3 font-bold">{cell}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-navy-100">
                    <td className="px-5 py-4 font-bold text-navy-800">{item.donor?.fullName || "Supporter"}</td>
                    <td className="px-5 py-4">
                      <p className="text-navy-700">{item.donor?.email || "—"}</p>
                      <p className="mt-1 text-xs text-navy-400">{item.donor?.mobile || "—"}</p>
                    </td>
                    <td className="px-5 py-4 font-bold text-navy-800">{money.format(Math.round((item.amountPaise || 0) / 100))}</td>
                    <td className="px-5 py-4 capitalize text-navy-600">{item.paymentMethod?.replace(/_/g, " ") || "—"}</td>
                    <td className="px-5 py-4 text-navy-500">{fmtDate(item.donationAt || item.createdAt)}</td>
                    <td className="px-5 py-4"><StatusBadge status={item.status} /></td>
                    <td className="px-5 py-4 font-mono text-xs text-navy-500">{item.paymentReference || "—"}</td>
                    <td className="px-5 py-4">
                      <Link to={`/admin/donations/${item.id}`} className="inline-flex items-center gap-1 font-bold text-orange-600 hover:text-orange-700">
                        <Eye size={15} /> View
                      </Link>
                    </td>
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

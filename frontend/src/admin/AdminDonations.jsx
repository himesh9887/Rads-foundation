import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { demoDonations } from "./mock/adminMockData";
import { DemoNotice, EmptyState, PageHeader, SearchField, StatusBadge } from "./components/AdminUI";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function downloadDemoCsv(rows) {
  const headings = ["Demo donor", "Email", "Mobile", "Amount (INR)", "Date", "Demo status", "Demo transaction ID"];
  const cells = rows.map((item) => [item.donor, item.email, item.mobile, item.amount, item.date, item.status, item.transactionId]);
  const escape = (value) => `"${String(value).replaceAll('"', '""')}"`;
  const csv = [headings, ...cells].map((row) => row.map(escape).join(",")).join("\n");
  const href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a"); anchor.href = href; anchor.download = "rads-demo-donations.csv"; anchor.click(); URL.revokeObjectURL(href);
}

export default function AdminDonations() {
  const [query, setQuery] = useState(""); const [status, setStatus] = useState("All");
  const rows = useMemo(() => demoDonations.filter((item) => (status === "All" || item.status === status) && `${item.donor} ${item.email} ${item.transactionId}`.toLowerCase().includes(query.toLowerCase())), [query, status]);
  return <div className="space-y-6"><PageHeader title="Donations" description="A prototype table. These are not real payments and must never be used for accounting." action={<button type="button" onClick={() => downloadDemoCsv(rows)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-soft transition hover:bg-orange-600"><Download size={17} /> Export demo CSV</button>} /><DemoNotice /><section className="rounded-2xl border border-navy-100 bg-white p-4 shadow-soft sm:p-5"><div className="flex flex-col gap-3 sm:flex-row"><SearchField value={query} onChange={setQuery} placeholder="Search demo donations" /><label className="min-w-40"><span className="sr-only">Payment status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-11 w-full rounded-xl border bg-white px-3 text-sm font-medium text-navy-700 outline-none focus:border-orange-500"><option>All</option><option>Successful</option><option>Pending</option><option>Failed</option></select></label></div></section><section className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-soft">{rows.length === 0 ? <div className="p-5"><EmptyState title="No demo donations match" /></div> : <div className="overflow-x-auto"><table className="min-w-[950px] w-full text-left text-sm"><thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500"><tr>{["Donor", "Contact", "Amount", "Date", "Status", "Transaction ID"].map((cell) => <th key={cell} className="px-5 py-3 font-bold">{cell}</th>)}</tr></thead><tbody>{rows.map((item) => <tr key={item.id} className="border-t border-navy-100"><td className="px-5 py-4 font-bold text-navy-800">{item.donor}</td><td className="px-5 py-4"><p className="text-navy-700">{item.email}</p><p className="mt-1 text-xs text-navy-400">{item.mobile}</p></td><td className="px-5 py-4 font-bold text-navy-800">{money.format(item.amount)}</td><td className="px-5 py-4 text-navy-500">{item.date}</td><td className="px-5 py-4"><StatusBadge status={item.status} /></td><td className="px-5 py-4 font-mono text-xs text-navy-500">{item.transactionId}</td></tr>)}</tbody></table></div>}</section></div>;
}

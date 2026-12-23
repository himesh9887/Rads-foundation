import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Download, ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import { EmptyState, PageHeader, SearchField, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

const CATEGORIES = [
  "Food Relief",
  "Healthcare Camp",
  "Education",
  "Blood Donation Camp",
  "Women Empowerment",
  "Rural Development",
  "Logistics & Transport",
  "Event / Camp",
  "Office / Admin",
  "Other",
];

const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];

function createEmpty() {
  return {
    title: "",
    category: "Food Relief",
    amountRupees: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    paidTo: "",
    paymentMode: "cash",
    billNumber: "",
    description: "",
    status: "published",
  };
}

export default function AdminExpenses() {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({ totalPaise: 0, todayPaise: 0, monthPaise: 0, byCategory: [] });
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(createEmpty);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await adminApi.list("expenses", { search, category: categoryFilter, pageSize: 100 });
      setItems(r.items || []);
      setTotal(Number(r.total ?? r.items?.length ?? 0));
      if (r.summary) setSummary(r.summary);
    } catch (err) {
      setError(err.message || "Failed to load expenses.");
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const setField = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function openNew() {
    setEditing(null);
    setForm(createEmpty());
    setShowForm(true);
    setNotice("");
  }

  function openEdit(item) {
    setEditing(item);
    setForm({
      title: item.title || "",
      category: item.category || "General",
      amountRupees: item.amountPaise ? String(item.amountPaise / 100) : "",
      expenseDate: item.expenseDate || new Date().toISOString().slice(0, 10),
      paidTo: item.paidTo || "",
      paymentMode: item.paymentMode || "cash",
      billNumber: item.billNumber || "",
      description: item.description || "",
      status: item.status || "published",
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const amountPaise = Math.round((Number(form.amountRupees) || 0) * 100);
      if (amountPaise <= 0) throw new Error("Enter a valid expense amount.");
      const payload = {
        title: form.title.trim(),
        category: form.category,
        amountPaise,
        expenseDate: form.expenseDate,
        paidTo: form.paidTo.trim() || null,
        paymentMode: form.paymentMode,
        billNumber: form.billNumber.trim() || null,
        description: form.description.trim() || null,
        status: form.status,
      };
      if (editing) {
        await adminApi.update("expenses", editing.id, payload);
        setNotice("Expense updated.");
      } else {
        await adminApi.create("expenses", payload);
        setNotice(
          payload.status === "published"
            ? "Expense added & published! It is now visible on the Website Transparency page."
            : "Expense saved as draft."
        );
      }
      setShowForm(false);
      setEditing(null);
      setForm(createEmpty());
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(item) {
    setError("");
    try {
      await adminApi.update("expenses", item.id, {
        status: item.status === "published" ? "draft" : "published",
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(item) {
    if (!confirm(`Delete expense "${item.title}"?`)) return;
    try {
      await adminApi.remove("expenses", item.id);
      setNotice("Expense deleted.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function exportCsv() {
    const q = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const rows = [
      ["Date", "Title", "Category", "Amount (INR)", "Paid To", "Payment Mode", "Bill No", "Status", "Notes"],
      ...items.map((i) => [
        i.expenseDate,
        i.title,
        i.category,
        (i.amountPaise / 100).toFixed(2),
        i.paidTo || "",
        i.paymentMode,
        i.billNumber || "",
        i.status,
        i.description || "",
      ]),
    ];
    const csv = rows.map((r) => r.map(q).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rads-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses Digital Record"
        description={`${total} recorded expense${total === 1 ? "" : "s"}. Published entries appear automatically on the website Transparency page with live totals.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/transparency"
              className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50"
            >
              <ExternalLink size={15} /> View on Website
            </Link>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50"
            >
              <Download size={15} /> Export CSV
            </button>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600"
            >
              <Plus size={16} /> Add Expense
            </button>
          </div>
        }
      />

      {/* KPI Totals */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-5 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-wider text-orange-700">Today&apos;s Expense</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-navy-900">
            {money.format(Math.round((summary.todayPaise || 0) / 100))}
          </p>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">This Month</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-navy-900">
            {money.format(Math.round((summary.monthPaise || 0) / 100))}
          </p>
        </div>
        <div className="rounded-2xl border border-navy-200 bg-navy-900 p-5 text-white shadow-soft">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Total All-Time Expenses</p>
          <p className="mt-1 font-display text-3xl font-extrabold">
            {money.format(Math.round((summary.totalPaise || 0) / 100))}
          </p>
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <span className="flex items-center gap-2"><CheckCircle2 size={16} /> {notice}</span>
          <Link to="/transparency" className="font-bold text-emerald-700 underline">Open Transparency Page →</Link>
        </div>
      )}

      {showForm && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy-900">{editing ? "Edit Expense" : "Record New Expense"}</h2>
            <button onClick={() => setShowForm(false)} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button>
          </div>

          <form onSubmit={handleSave} className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-bold text-navy-700">
              Expense Title / Purpose *
              <input required value={form.title} onChange={setField("title")} placeholder="e.g. Ration kits for 50 families" className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
            </label>
            <label className="text-sm font-bold text-navy-700">
              Category *
              <select value={form.category} onChange={setField("category")} className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="text-sm font-bold text-navy-700">
              Amount (INR ₹) *
              <input required type="number" step="0.01" min="1" value={form.amountRupees} onChange={setField("amountRupees")} placeholder="e.g. 12500" className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
            </label>
            <label className="text-sm font-bold text-navy-700">
              Expense Date *
              <input required type="date" value={form.expenseDate} onChange={setField("expenseDate")} className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
            </label>
            <label className="text-sm font-bold text-navy-700">
              Paid To / Vendor
              <input value={form.paidTo} onChange={setField("paidTo")} placeholder="e.g. Sharma Kirana Store" className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
            </label>
            <label className="text-sm font-bold text-navy-700">
              Payment Mode
              <select value={form.paymentMode} onChange={setField("paymentMode")} className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500">
                {PAYMENT_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </label>
            <label className="text-sm font-bold text-navy-700">
              Bill / Receipt No (optional)
              <input value={form.billNumber} onChange={setField("billNumber")} placeholder="e.g. BILL-2026-44" className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
            </label>
            <label className="text-sm font-bold text-navy-700">
              Visibility
              <select value={form.status} onChange={setField("status")} className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500">
                <option value="published">Published (Visible on Website)</option>
                <option value="draft">Draft (Internal Only)</option>
              </select>
            </label>
            <label className="text-sm font-bold text-navy-700 md:col-span-2">
              Description / Notes
              <textarea rows={2} value={form.description} onChange={setField("description")} placeholder="Details about items purchased or camp expenditure…" className="mt-1.5 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-500" />
            </label>
            <div className="md:col-span-2 flex gap-3">
              <button type="submit" disabled={saving} className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-70">
                {saving ? "Saving…" : editing ? "Update Expense" : "Save Expense"}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border bg-white px-5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Category Breakdown */}
      {summary.byCategory?.length > 0 && (
        <section className="rounded-2xl border border-navy-100 bg-white p-5 shadow-soft">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-navy-600">Category-wise Total</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {summary.byCategory.map((c) => {
              const pct = summary.totalPaise > 0 ? Math.min(100, Math.round((c.totalPaise / summary.totalPaise) * 100)) : 0;
              return (
                <div key={c.category} className="rounded-xl border border-navy-100 bg-navy-50/40 p-3.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-navy-800">{c.category}</span>
                    <span className="text-orange-600">{money.format(Math.round(c.totalPaise / 100))} ({pct}%)</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-100">
                    <div className="h-full rounded-full bg-orange-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Ledger Table */}
      <section className="overflow-hidden rounded-2xl border bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row">
          <SearchField value={search} onChange={setSearch} placeholder="Search title, vendor, bill no…" />
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="min-h-11 rounded-xl border bg-white px-3 text-sm">
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-navy-500">Loading expenses…</div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No expenses recorded yet" description="Click 'Add Expense' above to record today's expenditure and show live transparency totals on the website." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[820px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase text-navy-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Title &amp; Notes</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Paid To / Mode</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t hover:bg-navy-50/40">
                    <td className="px-5 py-3.5 font-mono text-xs text-navy-600 whitespace-nowrap">{item.expenseDate}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-navy-900">{item.title}</p>
                      {item.billNumber && <p className="text-[11px] font-mono text-navy-400">Bill: {item.billNumber}</p>}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-navy-700">{item.category}</td>
                    <td className="px-5 py-3.5 text-xs text-navy-600">
                      <p>{item.paidTo || "—"}</p>
                      <p className="uppercase text-[10px] font-bold text-navy-400">{item.paymentMode}</p>
                    </td>
                    <td className="px-5 py-3.5 text-right font-extrabold text-navy-900 whitespace-nowrap">
                      {money.format(Math.round((item.amountPaise || 0) / 100))}
                    </td>
                    <td className="px-5 py-3.5"><StatusBadge status={item.status} /></td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button onClick={() => togglePublish(item)} className="mr-1 rounded-lg border px-2.5 py-1 text-xs font-bold text-navy-700 hover:bg-navy-50">
                        {item.status === "published" ? "Hide" : "Publish"}
                      </button>
                      <button onClick={() => openEdit(item)} className="p-1.5 text-navy-600 hover:text-navy-900" aria-label="Edit expense"><Pencil size={15} /></button>
                      <button onClick={() => handleDelete(item)} className="p-1.5 text-red-600 hover:text-red-800" aria-label="Delete expense"><Trash2 size={15} /></button>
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

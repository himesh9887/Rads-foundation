import { useEffect, useState, useCallback } from "react";
import { ChevronRight, Plus, Search, X, Pencil, Trash2, User } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader, EmptyState, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

const EMPTY_FORM = { fullName: "", email: "", mobile: "", address: "", city: "", state: "", pinCode: "" };

function DonorForm({ initial = EMPTY_FORM, onSave, onCancel, saving }) {
  const [form, setForm] = useState(initial);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  async function handleSubmit(e) {
    e.preventDefault();
    await onSave(form);
  }
  return (
    <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
      <label className="text-sm font-bold text-navy-700">Full Name *<input required value={form.fullName} onChange={set("fullName")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Email<input type="email" value={form.email} onChange={set("email")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Mobile<input value={form.mobile} onChange={set("mobile")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">City<input value={form.city} onChange={set("city")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700 md:col-span-2">Address<input value={form.address} onChange={set("address")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <div className="md:col-span-2 flex gap-3">
        <button type="submit" disabled={saving} className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-70">{saving ? "Saving…" : "Save donor"}</button>
        <button type="button" onClick={onCancel} className="rounded-xl border px-5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">Cancel</button>
      </div>
    </form>
  );
}

export default function AdminDonors() {
  const [donors, setDonors] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.list("donors", { page, search, pageSize: 20 });
      setDonors(result.items);
      setTotal(result.total);
    } catch (err) {
      setError(err.message || "Failed to load donors.");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  async function handleSave(form) {
    setSaving(true);
    try {
      if (editing) {
        await adminApi.update("donors", editing.id, form);
      } else {
        await adminApi.create("donors", form);
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this donor? This cannot be undone.")) return;
    try {
      await adminApi.remove("donors", id);
      if (selected?.id === id) setSelected(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Donors"
        description={`${total} donor${total === 1 ? "" : "s"} in the database.`}
        action={
          <button onClick={() => { setShowForm(true); setEditing(null); }} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600">
            <Plus size={16} /> Add donor
          </button>
        }
      />

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {showForm && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy-900">{editing ? "Edit Donor" : "Add New Donor"}</h2>
            <button onClick={() => { setShowForm(false); setEditing(null); }} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button>
          </div>
          <DonorForm initial={editing || EMPTY_FORM} onSave={handleSave} onCancel={() => { setShowForm(false); setEditing(null); }} saving={saving} />
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <section className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-soft">
          <div className="border-b border-navy-100 p-4 sm:p-5">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search donors by name, email or mobile…"
                className="min-h-11 w-full rounded-xl border bg-navy-50 pl-9 pr-3 text-sm outline-none focus:border-orange-500 focus:bg-white"
              />
            </div>
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-navy-500">Loading donors…</div>
          ) : donors.length === 0 ? (
            <div className="p-5"><EmptyState title="No donors found" description={search ? "Try a different search." : "Add the first donor using the button above."} /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-[600px] w-full text-left text-sm">
                <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
                  <tr>
                    <th className="px-5 py-3">Donor</th>
                    <th className="px-5 py-3">Contact</th>
                    <th className="px-5 py-3">City</th>
                    <th className="px-5 py-3">Added</th>
                    <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {donors.map((donor) => (
                    <tr key={donor.id} className={`border-t border-navy-100 ${selected?.id === donor.id ? "bg-orange-50/50" : ""}`}>
                      <td className="px-5 py-4 font-bold text-navy-800">{donor.fullName}</td>
                      <td className="px-5 py-4 text-navy-500">
                        <p>{donor.email || "—"}</p>
                        <p className="text-xs">{donor.mobile || "—"}</p>
                      </td>
                      <td className="px-5 py-4 text-navy-500">{donor.city || "—"}</td>
                      <td className="px-5 py-4 text-navy-500">{fmtDate(donor.createdAt)}</td>
                      <td className="px-5 py-4">
                        <div className="flex gap-1">
                          <button onClick={() => setSelected(donor)} title="View" className="rounded-lg p-2 text-orange-600 hover:bg-orange-50"><ChevronRight size={16} /></button>
                          <button onClick={() => { setEditing(donor); setShowForm(true); }} title="Edit" className="rounded-lg p-2 text-navy-600 hover:bg-navy-50"><Pencil size={16} /></button>
                          <button onClick={() => handleDelete(donor.id)} title="Delete" className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {total > 20 && (
            <div className="flex items-center justify-between border-t border-navy-100 px-5 py-3 text-sm">
              <span className="text-navy-500">Page {page} · {total} total</span>
              <div className="flex gap-2">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="rounded-lg px-3 py-1.5 text-navy-600 hover:bg-navy-50 disabled:opacity-40">Previous</button>
                <button disabled={page * 20 >= total} onClick={() => setPage(p => p + 1)} className="rounded-lg px-3 py-1.5 text-navy-600 hover:bg-navy-50 disabled:opacity-40">Next</button>
              </div>
            </div>
          )}
        </section>

        <aside className="rounded-2xl border border-navy-100 bg-white p-5 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-orange-600">Donor details</p>
          {selected ? (
            <div className="mt-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-orange-600">
                <User size={22} />
              </div>
              <h2 className="mt-3 text-xl font-extrabold">{selected.fullName}</h2>
              <div className="mt-3 space-y-1 text-sm text-navy-500">
                {selected.email && <p>📧 {selected.email}</p>}
                {selected.mobile && <p>📱 {selected.mobile}</p>}
                {selected.city && <p>📍 {[selected.address, selected.city, selected.state, selected.pinCode].filter(Boolean).join(", ")}</p>}
                <p className="text-xs text-navy-400">Added: {fmtDate(selected.createdAt)}</p>
              </div>
              <div className="mt-4 flex gap-2">
                <button onClick={() => { setEditing(selected); setShowForm(true); }} className="rounded-xl border px-3 py-2 text-xs font-bold text-navy-700 hover:bg-navy-50">Edit donor</button>
                <button onClick={() => handleDelete(selected.id)} className="rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50">Delete</button>
              </div>
            </div>
          ) : (
            <div className="py-14 text-center text-sm text-navy-500">Select a donor to see details.</div>
          )}
        </aside>
      </div>
    </div>
  );
}

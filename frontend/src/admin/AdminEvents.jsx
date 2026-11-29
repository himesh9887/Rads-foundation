import { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, Pencil, X, Calendar, MapPin } from "lucide-react";
import { PageHeader, EmptyState, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const EMPTY = { title: "", slug: "", description: "", eventAt: "", location: "", category: "", status: "draft" };

function EventForm({ initial = EMPTY, onSave, onCancel, saving }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial, eventAt: initial.eventAt ? initial.eventAt.slice(0, 16) : "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="grid gap-4 md:grid-cols-2">
      <label className="text-sm font-bold text-navy-700">Title *<input required value={form.title} onChange={(e) => { setForm((f) => ({ ...f, title: e.target.value, slug: slugify(e.target.value) })); }} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Slug<input value={form.slug} onChange={set("slug")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm font-mono outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Date &amp; Time<input type="datetime-local" value={form.eventAt} onChange={set("eventAt")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Location<input value={form.location} onChange={set("location")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Category<input value={form.category} onChange={set("category")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Status<select value={form.status} onChange={set("status")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500"><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
      <label className="text-sm font-bold text-navy-700 md:col-span-2">Description<textarea value={form.description} onChange={set("description")} rows={3} className="mt-2 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-500" /></label>
      <div className="md:col-span-2 flex gap-3">
        <button type="submit" disabled={saving} className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-70">{saving ? "Saving…" : "Save event"}</button>
        <button type="button" onClick={onCancel} className="rounded-xl border px-5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">Cancel</button>
      </div>
    </form>
  );
}

export default function AdminEvents() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await adminApi.list("events", { page, pageSize: 20 });
      setItems(r.items); setTotal(r.total);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  async function handleSave(form) {
    setSaving(true);
    try {
      const payload = { ...form, eventAt: form.eventAt ? new Date(form.eventAt).toISOString() : null };
      if (editing) await adminApi.update("events", editing.id, payload);
      else await adminApi.create("events", payload);
      setShowForm(false); setEditing(null); load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this event?")) return;
    try { await adminApi.remove("events", id); load(); }
    catch (err) { setError(err.message); }
  }

  async function togglePublish(item) {
    try { await adminApi.update("events", item.id, { status: item.status === "published" ? "draft" : "published" }); load(); }
    catch (err) { setError(err.message); }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Events" description={`${total} event${total === 1 ? "" : "s"} in the database.`}
        action={<button onClick={() => { setShowForm(true); setEditing(null); }} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600"><Plus size={16} /> Add event</button>} />
      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {showForm && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="font-bold text-navy-900">{editing ? "Edit Event" : "New Event"}</h2><button onClick={() => { setShowForm(false); setEditing(null); }} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button></div>
          <EventForm initial={editing} onSave={handleSave} onCancel={() => { setShowForm(false); setEditing(null); }} saving={saving} />
        </section>
      )}
      {loading ? <div className="py-12 text-center text-sm text-navy-500">Loading events…</div>
        : items.length === 0 ? <EmptyState title="No events yet" description="Create the first event using the button above." />
        : (
          <div className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-soft">
            <table className="min-w-[700px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
                <tr><th className="px-5 py-3">Title</th><th className="px-5 py-3">Date</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">Status</th><th className="px-5 py-3"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-navy-100">
                    <td className="px-5 py-4 font-bold text-navy-800">{item.title}<p className="mt-0.5 font-mono text-xs text-navy-400">{item.slug}</p></td>
                    <td className="px-5 py-4 text-navy-500"><Calendar size={13} className="inline mr-1" />{fmtDate(item.eventAt)}</td>
                    <td className="px-5 py-4 text-navy-500">{item.location ? <><MapPin size={13} className="inline mr-1" />{item.location}</> : "—"}</td>
                    <td className="px-5 py-4"><StatusBadge status={item.status} /></td>
                    <td className="px-5 py-4">
                      <div className="flex gap-1">
                        <button onClick={() => togglePublish(item)} title={item.status === "published" ? "Unpublish" : "Publish"} className="rounded-lg px-2 py-1 text-xs font-bold border text-navy-700 hover:bg-navy-50">{item.status === "published" ? "Unpublish" : "Publish"}</button>
                        <button onClick={() => { setEditing(item); setShowForm(true); }} className="rounded-lg p-2 text-navy-600 hover:bg-navy-50"><Pencil size={14} /></button>
                        <button onClick={() => handleDelete(item.id)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {total > 20 && (
              <div className="flex items-center justify-between border-t px-5 py-3 text-sm">
                <span className="text-navy-500">Page {page} · {total} total</span>
                <div className="flex gap-2">
                  <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="rounded-lg px-3 py-1.5 text-navy-600 hover:bg-navy-50 disabled:opacity-40">Previous</button>
                  <button disabled={page * 20 >= total} onClick={() => setPage(p => p + 1)} className="rounded-lg px-3 py-1.5 text-navy-600 hover:bg-navy-50 disabled:opacity-40">Next</button>
                </div>
              </div>
            )}
          </div>
        )}
    </div>
  );
}

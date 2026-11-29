import { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, Pencil, X } from "lucide-react";
import { PageHeader, EmptyState, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const EMPTY = { title: "", slug: "", shortDescription: "", description: "", category: "", status: "draft", displayOrder: 0 };

function ProgramForm({ initial = EMPTY, onSave, onCancel, saving }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="grid gap-4 md:grid-cols-2">
      <label className="text-sm font-bold text-navy-700">Title *<input required value={form.title} onChange={(e) => { setForm((f) => ({ ...f, title: e.target.value, slug: slugify(e.target.value) })); }} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Slug<input value={form.slug} onChange={set("slug")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm font-mono outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Category<input value={form.category} onChange={set("category")} placeholder="e.g. Education, Healthcare" className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Display Order<input type="number" value={form.displayOrder} onChange={set("displayOrder")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700">Status<select value={form.status} onChange={set("status")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500"><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
      <label className="text-sm font-bold text-navy-700 md:col-span-2">Short Description<textarea value={form.shortDescription} onChange={set("shortDescription")} rows={2} className="mt-2 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-500" /></label>
      <label className="text-sm font-bold text-navy-700 md:col-span-2">Full Description<textarea value={form.description} onChange={set("description")} rows={5} className="mt-2 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-500" /></label>
      <div className="md:col-span-2 flex gap-3">
        <button type="submit" disabled={saving} className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-70">{saving ? "Saving…" : "Save program"}</button>
        <button type="button" onClick={onCancel} className="rounded-xl border px-5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">Cancel</button>
      </div>
    </form>
  );
}

export default function AdminPrograms() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await adminApi.list("programs", { pageSize: 50 });
      setItems(r.items); setTotal(r.total);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleSave(form) {
    setSaving(true);
    try {
      const payload = { ...form, displayOrder: Number(form.displayOrder) || 0 };
      if (editing) await adminApi.update("programs", editing.id, payload);
      else await adminApi.create("programs", payload);
      setShowForm(false); setEditing(null); load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this program?")) return;
    try { await adminApi.remove("programs", id); load(); }
    catch (err) { setError(err.message); }
  }

  async function togglePublish(item) {
    try { await adminApi.update("programs", item.id, { status: item.status === "published" ? "draft" : "published" }); load(); }
    catch (err) { setError(err.message); }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Programs" description={`${total} program${total === 1 ? "" : "s"} in the database.`}
        action={<button onClick={() => { setShowForm(true); setEditing(null); }} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600"><Plus size={16} /> Add program</button>} />
      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {showForm && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="font-bold text-navy-900">{editing ? "Edit Program" : "New Program"}</h2><button onClick={() => { setShowForm(false); setEditing(null); }} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button></div>
          <ProgramForm initial={editing} onSave={handleSave} onCancel={() => { setShowForm(false); setEditing(null); }} saving={saving} />
        </section>
      )}
      {loading ? <div className="py-12 text-center text-sm text-navy-500">Loading programs…</div>
        : items.length === 0 ? <EmptyState title="No programs yet" description="Add the first program using the button above." />
        : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <article key={item.id} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-soft">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-navy-900">{item.title}</h3>
                    {item.category && <p className="mt-1 text-xs text-navy-400">{item.category}</p>}
                  </div>
                  <StatusBadge status={item.status} />
                </div>
                {item.shortDescription && <p className="mt-2 text-sm text-navy-500 line-clamp-2">{item.shortDescription}</p>}
                <p className="mt-2 font-mono text-xs text-navy-300">{item.slug}</p>
                <div className="mt-4 flex gap-2">
                  <button onClick={() => togglePublish(item)} className="rounded-lg border px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-navy-50">{item.status === "published" ? "Unpublish" : "Publish"}</button>
                  <button onClick={() => { setEditing(item); setShowForm(true); }} className="rounded-lg p-2 text-navy-600 hover:bg-navy-50"><Pencil size={14} /></button>
                  <button onClick={() => handleDelete(item.id)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={14} /></button>
                </div>
              </article>
            ))}
          </div>
        )}
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { adminApi } from "../services/adminApi";
import { EmptyState, PageHeader, StatusBadge } from "./components/AdminUI";

const EMPTY_FORM = { section: "homepage", contentKey: "", title: "", body: "", status: "published" };

export default function AdminContent() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.list("content", { pageSize: 50 });
      setItems(result.items || []);
    } catch (err) {
      setError(err.message || "Failed to load content records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setNotice("");
  }

  function openEdit(item) {
    setEditing(item);
    setForm({
      section: item.section || "homepage",
      contentKey: item.contentKey || "",
      title: item.value?.title || "",
      body: item.value?.body || "",
      status: item.status || "published",
    });
    setShowForm(true);
    setNotice("");
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        section: form.section.trim(),
        contentKey: form.contentKey.trim(),
        value: { title: form.title.trim(), body: form.body.trim() },
        status: form.status,
      };
      if (editing) await adminApi.update("content", editing.id, payload);
      else await adminApi.create("content", payload);
      setShowForm(false);
      setEditing(null);
      setNotice("Content saved to database.");
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this content block?")) return;
    try {
      await adminApi.remove("content", id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content management"
        description={`${items.length} content block${items.length === 1 ? "" : "s"} in the database.`}
        action={
          <button onClick={openNew} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600">
            <Plus size={16} /> Add content block
          </button>
        }
      />

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

      {showForm && (
        <form onSubmit={handleSave} className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy-900">{editing ? "Edit content block" : "New content block"}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="text-sm font-bold text-navy-700">
              Section *
              <input required value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} placeholder="homepage" className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm" />
            </label>
            <label className="text-sm font-bold text-navy-700">
              Content Key *
              <input required value={form.contentKey} onChange={(e) => setForm({ ...form, contentKey: e.target.value })} placeholder="hero_headline" className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 font-mono text-sm" />
            </label>
            <label className="text-sm font-bold text-navy-700">
              Status
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </label>
            <label className="text-sm font-bold text-navy-700 md:col-span-3">
              Heading
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm" />
            </label>
            <label className="text-sm font-bold text-navy-700 md:col-span-3">
              Body text
              <textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="mt-2 w-full rounded-xl border bg-white px-3 py-2 text-sm" />
            </label>
          </div>
          <button type="submit" disabled={saving} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-70">
            <Save size={16} /> {saving ? "Saving…" : "Save to database"}
          </button>
        </form>
      )}

      <section className="rounded-2xl border bg-white p-5 shadow-soft">
        {loading ? (
          <div className="py-8 text-center text-sm text-navy-500">Loading content…</div>
        ) : items.length === 0 ? (
          <EmptyState title="No custom content blocks yet" description="Add a content block when you want to store custom copy in the database." />
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <article key={item.id} className="flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-orange-600">{item.section}.{item.contentKey}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <h3 className="mt-1 font-bold text-navy-900">{item.value?.title || "Untitled"}</h3>
                  {item.value?.body && <p className="mt-1 text-sm text-navy-500">{item.value.body}</p>}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(item)} className="rounded-lg border px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-navy-50">Edit</button>
                  <button onClick={() => handleDelete(item.id)} className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50" aria-label="Delete content"><Trash2 size={15} /></button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

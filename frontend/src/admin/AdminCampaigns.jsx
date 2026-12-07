import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { EmptyState, PageHeader, SearchField, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const slugify = (str) => String(str || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const EMPTY = { title: "", slug: "", category: "", targetRupees: "", description: "", status: "draft" };

function CampaignForm({ initial, onSave, onCancel, saving }) {
  const base = initial
    ? {
        title: initial.title || "",
        slug: initial.slug || "",
        category: initial.category || "",
        targetRupees: initial.targetPaise ? String(Math.round(initial.targetPaise / 100)) : "",
        description: initial.description || "",
        status: initial.status || "draft",
      }
    : EMPTY;
  const [form, setForm] = useState(base);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          title: form.title.trim(),
          slug: slugify(form.slug || form.title),
          category: form.category.trim(),
          targetPaise: Math.max(100, Math.round((Number(form.targetRupees) || 0) * 100)),
          description: form.description.trim(),
          status: form.status,
        });
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <label className="text-sm font-bold text-navy-700">
        Title *
        <input
          required
          value={form.title}
          onChange={(e) => {
            const title = e.target.value;
            setForm((f) => ({ ...f, title, slug: initial?.id ? f.slug : slugify(title) }));
          }}
          className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500"
        />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Slug
        <input value={form.slug} onChange={set("slug")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 font-mono text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Category
        <input value={form.category} onChange={set("category")} placeholder="e.g. Education, Healthcare" className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Target Amount (INR) *
        <input type="number" min="1" required value={form.targetRupees} onChange={set("targetRupees")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Status
        <select value={form.status} onChange={set("status")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500">
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
      </label>
      <label className="text-sm font-bold text-navy-700 md:col-span-2">
        Description
        <textarea rows={3} value={form.description} onChange={set("description")} className="mt-2 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-500" />
      </label>
      <div className="md:col-span-2 flex gap-3">
        <button type="submit" disabled={saving} className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-70">
          {saving ? "Saving…" : "Save campaign"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-xl border px-5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function AdminCampaigns() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.list("campaigns", { search, status, pageSize: 50 });
      setItems(result.items || []);
      setTotal(Number(result.total ?? result.items?.length ?? 0));
    } catch (err) {
      setError(err.message || "Failed to load campaigns.");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function handleSave(payload) {
    setSaving(true);
    setError("");
    try {
      if (editing) await adminApi.update("campaigns", editing.id, payload);
      else await adminApi.create("campaigns", payload);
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
    if (!confirm("Delete this campaign?")) return;
    try {
      await adminApi.remove("campaigns", id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campaigns"
        description={`${total} campaign${total === 1 ? "" : "s"} in the database.`}
        action={
          <button onClick={() => { setShowForm(true); setEditing(null); }} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600">
            <Plus size={16} /> Add campaign
          </button>
        }
      />

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {showForm && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy-900">{editing ? "Edit Campaign" : "New Campaign"}</h2>
            <button onClick={() => { setShowForm(false); setEditing(null); }} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button>
          </div>
          <CampaignForm key={editing?.id || "new"} initial={editing} onSave={handleSave} onCancel={() => { setShowForm(false); setEditing(null); }} saving={saving} />
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row">
          <SearchField value={search} onChange={setSearch} placeholder="Search campaigns" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="min-h-11 rounded-xl border bg-white px-3 text-sm">
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-navy-500">Loading campaigns…</div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No campaigns yet" description="Create your first fundraising campaign using the Add campaign button above." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[760px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase text-navy-500">
                <tr>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Target</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-5 py-4 font-bold text-navy-800">{item.title}</td>
                    <td className="px-5 py-4 text-navy-600">{item.category || "—"}</td>
                    <td className="px-5 py-4 font-semibold text-navy-800">{money.format(Math.round((item.targetPaise || 0) / 100))}</td>
                    <td className="px-5 py-4"><StatusBadge status={item.status} /></td>
                    <td className="px-5 py-4">
                      <button onClick={() => { setEditing(item); setShowForm(true); }} className="p-2 text-navy-600" aria-label="Edit campaign"><Pencil size={17} /></button>
                      <button onClick={() => handleDelete(item.id)} className="p-2 text-red-600" aria-label="Delete campaign"><Trash2 size={17} /></button>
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

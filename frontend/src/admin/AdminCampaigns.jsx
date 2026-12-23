import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { EmptyState, PageHeader, SearchField, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";
import { compressImageFileToDataUrl } from "../utils/idCardDownload";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const slugify = (str) => String(str || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const EMPTY = {
  title: "",
  slug: "",
  category: "Healthcare",
  purpose: "",
  location: "",
  targetRupees: "",
  raisedRupees: "0",
  startDate: "",
  endDate: "",
  coverImageUrl: "",
  description: "",
  status: "published",
};

function CampaignForm({ initial, onSave, onCancel, saving }) {
  const base = initial
    ? {
        title: initial.title || "",
        slug: initial.slug || "",
        category: initial.category || "Healthcare",
        purpose: initial.purpose || "",
        location: initial.location || "",
        targetRupees: initial.targetPaise ? String(Math.round(initial.targetPaise / 100)) : "",
        raisedRupees: initial.raisedPaise ? String(Math.round(initial.raisedPaise / 100)) : "0",
        startDate: initial.startDate ? String(initial.startDate).slice(0, 10) : "",
        endDate: initial.endDate ? String(initial.endDate).slice(0, 10) : "",
        coverImageUrl: initial.coverImageUrl || "",
        description: initial.description || "",
        status: initial.status || "published",
      }
    : EMPTY;
  const [form, setForm] = useState(base);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function handlePhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxSize: 800, quality: 0.8 });
      setForm((f) => ({ ...f, coverImageUrl: dataUrl }));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          title: form.title.trim(),
          slug: slugify(form.slug || form.title),
          category: form.category.trim(),
          purpose: form.purpose.trim() || null,
          location: form.location.trim() || null,
          targetPaise: Math.max(100, Math.round((Number(form.targetRupees) || 0) * 100)),
          raisedPaise: Math.max(0, Math.round((Number(form.raisedRupees) || 0) * 100)),
          startDate: form.startDate ? new Date(`${form.startDate}T00:00:00Z`).toISOString() : null,
          endDate: form.endDate ? new Date(`${form.endDate}T23:59:59Z`).toISOString() : null,
          coverImageUrl: form.coverImageUrl || null,
          description: form.description.trim(),
          status: form.status,
        });
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <label className="text-sm font-bold text-navy-700">
        Camp / Campaign Title *
        <input
          required
          placeholder="e.g. Winter Blanket & Food Relief Camp"
          value={form.title}
          onChange={(e) => {
            const title = e.target.value;
            setForm((f) => ({ ...f, title, slug: initial?.id ? f.slug : slugify(title) }));
          }}
          className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500"
        />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Slug
        <input value={form.slug} onChange={set("slug")} className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 font-mono text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Purpose of Donation Camp *
        <input required value={form.purpose} onChange={set("purpose")} placeholder="e.g. Free Medical Checkup & Medicines for 200 villagers" className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Category
        <input value={form.category} onChange={set("category")} placeholder="e.g. Healthcare, Food Relief, Education, Blood Camp" className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Camp Location
        <input value={form.location} onChange={set("location")} placeholder="e.g. Chawandi Kalan, Tijara, Rajasthan" className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Status
        <select value={form.status} onChange={set("status")} className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500">
          <option value="published">Published (Visible on Website)</option>
          <option value="draft">Draft (Hidden)</option>
          <option value="archived">Archived / Completed</option>
        </select>
      </label>
      <label className="text-sm font-bold text-navy-700">
        Target Amount (INR ₹) *
        <input type="number" min="1" required value={form.targetRupees} onChange={set("targetRupees")} placeholder="e.g. 50000" className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Amount Raised So Far (INR ₹)
        <input type="number" min="0" value={form.raisedRupees} onChange={set("raisedRupees")} placeholder="e.g. 18000" className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Start Date
        <input type="date" value={form.startDate} onChange={set("startDate")} className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        End Date
        <input type="date" value={form.endDate} onChange={set("endDate")} className="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <div className="md:col-span-2">
        <p className="text-sm font-bold text-navy-700">Camp Cover Photo (optional)</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-4">
          {form.coverImageUrl && (
            <div className="relative">
              <img src={form.coverImageUrl} alt="Camp cover" className="h-20 w-32 rounded-xl border object-cover" />
              <button type="button" onClick={() => setForm((f) => ({ ...f, coverImageUrl: "" }))} className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white"><X size={12} /></button>
            </div>
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-navy-200 bg-white px-4 py-2 text-xs font-bold text-navy-700 hover:bg-navy-50">
            <Upload size={14} /> {uploading ? "Processing…" : "Upload Photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} className="sr-only" />
          </label>
        </div>
      </div>
      <label className="text-sm font-bold text-navy-700 md:col-span-2">
        Full Description
        <textarea rows={3} value={form.description} onChange={set("description")} placeholder="Describe who this donation camp helps and how funds will be utilized…" className="mt-1.5 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-500" />
      </label>
      <div className="md:col-span-2 flex gap-3">
        <button type="submit" disabled={saving || uploading} className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-70">
          {saving ? "Saving…" : "Save Donation Camp"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-xl border bg-white px-5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">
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

  async function togglePublish(item) {
    try {
      await adminApi.update("campaigns", item.id, {
        status: item.status === "published" ? "draft" : "published",
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this donation camp?")) return;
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
        title="Donation Camps & Campaigns"
        description={`${total} camp${total === 1 ? "" : "s"} stored. Published camps appear live on /camps, /donate, and /transparency.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/camps" className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">
              <ExternalLink size={15} /> View Website Camps
            </Link>
            <button onClick={() => { setShowForm(true); setEditing(null); }} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600">
              <Plus size={16} /> Add Donation Camp
            </button>
          </div>
        }
      />

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {showForm && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy-900">{editing ? "Edit Donation Camp" : "New Donation Camp"}</h2>
            <button onClick={() => { setShowForm(false); setEditing(null); }} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button>
          </div>
          <CampaignForm key={editing?.id || "new"} initial={editing} onSave={handleSave} onCancel={() => { setShowForm(false); setEditing(null); }} saving={saving} />
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row">
          <SearchField value={search} onChange={setSearch} placeholder="Search donation camps" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="min-h-11 rounded-xl border bg-white px-3 text-sm">
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-navy-500">Loading camps…</div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No donation camps yet" description="Create your first purpose-based donation camp above and publish it to the website." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[820px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase text-navy-500">
                <tr>
                  <th className="px-5 py-3">Camp &amp; Purpose</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Progress</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const pct = item.targetPaise > 0 ? Math.min(100, Math.round(((item.raisedPaise || 0) / item.targetPaise) * 100)) : 0;
                  return (
                    <tr key={item.id} className="border-t">
                      <td className="px-5 py-4">
                        <p className="font-bold text-navy-900">{item.title}</p>
                        {item.purpose && <p className="text-xs text-orange-600 font-medium">{item.purpose}</p>}
                        {item.location && <p className="text-[11px] text-navy-400">{item.location}</p>}
                      </td>
                      <td className="px-5 py-4 text-navy-600">{item.category || "—"}</td>
                      <td className="px-5 py-4 min-w-[180px]">
                        <p className="text-xs font-bold text-navy-800">
                          {money.format(Math.round((item.raisedPaise || 0) / 100))} / {money.format(Math.round((item.targetPaise || 0) / 100))} ({pct}%)
                        </p>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-navy-100">
                          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="px-5 py-4"><StatusBadge status={item.status} /></td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <button onClick={() => togglePublish(item)} className="mr-1 rounded-lg border px-2.5 py-1 text-xs font-bold text-navy-700 hover:bg-navy-50">
                          {item.status === "published" ? "Unpublish" : "Publish"}
                        </button>
                        <button onClick={() => { setEditing(item); setShowForm(true); }} className="p-2 text-navy-600" aria-label="Edit camp"><Pencil size={17} /></button>
                        <button onClick={() => handleDelete(item.id)} className="p-2 text-red-600" aria-label="Delete camp"><Trash2 size={17} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

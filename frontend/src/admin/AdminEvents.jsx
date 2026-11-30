import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, Pencil, X, Calendar, MapPin, Upload, ExternalLink } from "lucide-react";
import { PageHeader, EmptyState, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

function toDateTimeLocal(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function slugify(str) {
  return String(str || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const EMPTY = {
  title: "",
  slug: "",
  description: "",
  eventAt: "",
  location: "",
  category: "",
  mediaId: null,
  status: "published",
};

function EventForm({ initial, uploadMode, onSave, onCancel, saving }) {
  const base = initial || EMPTY;
  const [form, setForm] = useState({
    ...EMPTY,
    ...base,
    eventAt: toDateTimeLocal(base.eventAt),
  });
  const [mediaPreview, setMediaPreview] = useState(base.media || null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
      if (!allowedTypes.includes(file.type)) {
        throw new Error("Unsupported image format. Use JPG, PNG, or WebP.");
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error("Images must be 10 MB or smaller.");
      }
      let media;
      if (uploadMode === "local") {
        const data = new FormData();
        data.append("file", file);
        media = await adminApi.upload("local-upload", data);
      } else {
        const sigData = await adminApi.create("upload-signature", { type: "image" });
        const data = new FormData();
        data.append("file", file);
        data.append("api_key", sigData.apiKey);
        data.append("timestamp", sigData.timestamp);
        data.append("signature", sigData.signature);
        data.append("folder", sigData.folder);
        const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${sigData.cloudName}/image/upload`, { method: "POST", body: data });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadData.error?.message || "Upload failed.");
        media = await adminApi.create("media", {
          type: "image",
          cloudinaryPublicId: uploadData.public_id,
        });
      }
      setMediaPreview(media);
      setForm((f) => ({ ...f, mediaId: media.id }));
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="grid gap-4 md:grid-cols-2">
      <label className="text-sm font-bold text-navy-700">
        Title *
        <input
          required
          placeholder="e.g. Annual Health Camp"
          value={form.title}
          onChange={(e) => {
            const title = e.target.value;
            setForm((f) => ({ ...f, title, slug: base.id ? f.slug : slugify(title) }));
          }}
          className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500"
        />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Slug
        <input value={form.slug} onChange={set("slug")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm font-mono outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Date &amp; Time
        <input type="datetime-local" value={form.eventAt} onChange={set("eventAt")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Location
        <input placeholder="e.g. Shirwal Village, Maharashtra" value={form.location} onChange={set("location")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Category
        <input placeholder="e.g. Healthcare, Food Relief, Education" value={form.category} onChange={set("category")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
      </label>
      <label className="text-sm font-bold text-navy-700">
        Status
        <select value={form.status} onChange={set("status")} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500">
          <option value="published">Published (Visible on Website)</option>
          <option value="draft">Draft (Hidden from Website)</option>
          <option value="archived">Archived</option>
        </select>
      </label>
      <label className="text-sm font-bold text-navy-700 md:col-span-2">
        Description
        <textarea placeholder="Write event details..." value={form.description} onChange={set("description")} rows={3} className="mt-2 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-500" />
      </label>

      {(uploadMode === "local" || uploadMode === "cloudinary") && (
        <div className="md:col-span-2">
          <p className="text-sm font-bold text-navy-700">Event Photo (optional)</p>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            {mediaPreview?.secureUrl && (
              <div className="relative">
                <img src={mediaPreview.secureUrl} alt={form.title || "Event cover"} className="h-24 w-36 rounded-xl border object-cover" />
                <button
                  type="button"
                  onClick={() => { setMediaPreview(null); setForm((f) => ({ ...f, mediaId: null })); }}
                  className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow"
                  aria-label="Remove event photo"
                >
                  <X size={12} />
                </button>
              </div>
            )}
            <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-navy-200 bg-white px-4 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50 ${uploading ? "opacity-60 cursor-not-allowed" : ""}`}>
              <Upload size={15} /> {uploading ? "Uploading…" : mediaPreview ? "Change Photo" : "Upload Photo"}
              <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={handlePhotoUpload} disabled={uploading} className="sr-only" />
            </label>
          </div>
          {uploadError && <p className="mt-1.5 text-xs text-red-600">{uploadError}</p>}
        </div>
      )}

      <div className="md:col-span-2 flex gap-3">
        <button type="submit" disabled={saving || uploading} className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-70">{saving ? "Saving…" : "Save event"}</button>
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
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [uploadMode, setUploadMode] = useState("local");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await adminApi.list("events", { page, pageSize: 20 });
      setItems(r.items); setTotal(r.total);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    adminApi.list("upload-config")
      .then((cfg) => setUploadMode(cfg?.mode || "unconfigured"))
      .catch(() => setUploadMode("unconfigured"));
  }, []);

  async function handleSave(form) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        slug: slugify(form.slug || form.title),
        eventAt: form.eventAt ? new Date(form.eventAt).toISOString() : null,
      };
      if (editing) {
        await adminApi.update("events", editing.id, payload);
        setNotice("Event updated.");
      } else {
        await adminApi.create("events", payload);
        setNotice(
          payload.status === "published"
            ? "Event saved & published! It is now visible on the website Events page."
            : "Event saved as draft."
        );
      }
      setShowForm(false); setEditing(null); load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this event?")) return;
    setError("");
    try {
      await adminApi.remove("events", id);
      setNotice("Event deleted.");
      load();
    } catch (err) { setError(err.message); }
  }

  async function togglePublish(item) {
    setError("");
    try {
      await adminApi.update("events", item.id, { status: item.status === "published" ? "draft" : "published" });
      load();
    } catch (err) { setError(err.message); }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Events"
        description={`${total} event${total === 1 ? "" : "s"} stored.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/events" className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">
              <ExternalLink size={15} /> View Website Events
            </Link>
            <button onClick={() => { setShowForm(true); setEditing(null); setNotice(""); }} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600">
              <Plus size={16} /> Add event
            </button>
          </div>
        }
      />
      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <span>{notice}</span>
          <Link to="/events" className="font-bold text-emerald-700 underline hover:text-emerald-900">
            Open Website Events →
          </Link>
        </div>
      )}
      {showForm && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy-900">{editing ? "Edit Event" : "New Event"}</h2>
            <button onClick={() => { setShowForm(false); setEditing(null); }} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button>
          </div>
          <EventForm
            key={editing?.id || "new"}
            initial={editing}
            uploadMode={uploadMode}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditing(null); }}
            saving={saving}
          />
        </section>
      )}
      {loading ? <div className="py-12 text-center text-sm text-navy-500">Loading events…</div>
        : items.length === 0 ? <EmptyState title="No events yet" description="Create the first event using the button above." />
        : (
          <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-soft">
            <table className="min-w-[700px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
                <tr><th className="px-5 py-3">Title</th><th className="px-5 py-3">Date</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">Status</th><th className="px-5 py-3"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-navy-100">
                    <td className="px-5 py-4 font-bold text-navy-800">
                      <div className="flex items-center gap-3">
                        {item.media?.secureUrl && (
                          <img src={item.media.secureUrl} alt={item.title} className="h-11 w-14 shrink-0 rounded-lg object-cover" />
                        )}
                        <div>
                          <p>{item.title}</p>
                          <p className="mt-0.5 font-mono text-xs font-normal text-navy-400">{item.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-navy-500"><Calendar size={13} className="inline mr-1" />{fmtDate(item.eventAt)}</td>
                    <td className="px-5 py-4 text-navy-500">{item.location ? <><MapPin size={13} className="inline mr-1" />{item.location}</> : "—"}</td>
                    <td className="px-5 py-4"><StatusBadge status={item.status} /></td>
                    <td className="px-5 py-4">
                      <div className="flex gap-1">
                        <button onClick={() => togglePublish(item)} title={item.status === "published" ? "Unpublish" : "Publish"} className="rounded-lg px-2 py-1 text-xs font-bold border text-navy-700 hover:bg-navy-50">{item.status === "published" ? "Unpublish" : "Publish"}</button>
                        <button onClick={() => { setEditing(item); setShowForm(true); }} className="rounded-lg p-2 text-navy-600 hover:bg-navy-50" aria-label={`Edit ${item.title}`}><Pencil size={14} /></button>
                        <button onClick={() => handleDelete(item.id)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label={`Delete ${item.title}`}><Trash2 size={14} /></button>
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

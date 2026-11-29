import { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, Image, Video, Upload, X, Pencil } from "lucide-react";
import { PageHeader, EmptyState, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const TABS = ["All", "Photos", "Videos"];
const PLACEMENTS = ["gallery", "home", "about", "story", "education", "healthcare", "women-empowerment", "food-relief", "rural-development", "events", "programs"];

const EMPTY_FORM = {
  title: "",
  altText: "",
  shortDescription: "",
  location: "",
  status: "draft",
  tags: [],
  featured: false,
  categoryId: "",
  placements: ["gallery"],
  displayOrder: 0,
};

function UploadButton({ type, onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const allowedTypes = type === "image"
        ? ["image/jpeg", "image/png", "image/webp"]
        : ["video/mp4", "video/webm"];
      const maxBytes = type === "image" ? 10 * 1024 * 1024 : 100 * 1024 * 1024;
      if (!allowedTypes.includes(file.type)) throw new Error(`Unsupported ${type} format. Use ${type === "image" ? "JPG, PNG, or WebP" : "MP4 or WebM"}.`);
      if (file.size > maxBytes) throw new Error(`${type === "image" ? "Images" : "Videos"} must be ${type === "image" ? "10 MB" : "100 MB"} or smaller.`);
      // Get Cloudinary signature from our Worker
      const sigData = await adminApi.create("upload-signature", { type });
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", sigData.apiKey);
      form.append("timestamp", sigData.timestamp);
      form.append("signature", sigData.signature);
      form.append("folder", sigData.folder);

      const url = `https://api.cloudinary.com/v1_1/${sigData.cloudName}/${sigData.resourceType}/upload`;
      const uploadRes = await fetch(url, { method: "POST", body: form });
      const uploadData = await uploadRes.json();

      if (!uploadRes.ok) throw new Error(uploadData.error?.message || "Upload failed.");

      // Save media record to our DB
      const media = await adminApi.create("media", {
        type: sigData.resourceType === "video" ? "video" : "image",
        cloudinaryPublicId: uploadData.public_id,
        // The Worker verifies this public ID with Cloudinary and derives all
        // storage metadata server-side; do not trust browser-provided URLs.
      });

      onUploaded(media);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div>
      <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white ${type === "image" ? "bg-orange-500 hover:bg-orange-600" : "bg-navy-800 hover:bg-navy-700"} ${uploading ? "opacity-70 cursor-not-allowed" : ""}`}>
        {uploading ? (
          <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> Uploading…</>
        ) : (
          <><Upload size={16} /> Upload {type === "image" ? "Photo" : "Video"}</>
        )}
        <input type="file" accept={type === "image" ? ".jpg,.jpeg,.png,.webp" : ".mp4,.webm"} onChange={handleChange} disabled={uploading} className="sr-only" />
      </label>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default function AdminGallery() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [tab, setTab] = useState("All");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [pendingMedia, setPendingMedia] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [cloudinaryConfigured, setCloudinaryConfigured] = useState(true);
  const [categories, setCategories] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.list("gallery", { page, pageSize: 20 });
      setItems(result.items);
      setTotal(result.total);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    adminApi.list("gallery-categories", { pageSize: 100 })
      .then((result) => setCategories(result.items))
      .catch(() => setCategories([]));
  }, []);

  // Check if Cloudinary is configured by trying to get a signature
  useEffect(() => {
    adminApi.create("upload-signature", { type: "image" })
      .then(() => setCloudinaryConfigured(true))
      .catch((err) => {
        if (err.message?.includes("Cloudinary")) setCloudinaryConfigured(false);
      });
  }, []);

  async function handleSaveItem() {
    if (!pendingMedia) return;
    setSaving(true);
    try {
      await adminApi.create("gallery", {
        ...form,
        mediaId: pendingMedia.id,
        altText: form.altText || form.title,
      });
      setPendingMedia(null);
      setForm(EMPTY_FORM);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this gallery item?")) return;
    try {
      await adminApi.remove("gallery", id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function togglePublish(item) {
    try {
      await adminApi.update("gallery", item.id, {
        status: item.status === "published" ? "draft" : "published",
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = tab === "All" ? items : items.filter((i) => (tab === "Photos" ? i.media?.type === "image" : i.media?.type === "video"));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gallery"
        description={`${total} media item${total === 1 ? "" : "s"} in the database.`}
        action={
          <div className="flex gap-2">
            {cloudinaryConfigured ? (
              <>
                <UploadButton type="image" onUploaded={(media) => { setPendingMedia(media); setShowForm(true); }} />
                <UploadButton type="video" onUploaded={(media) => { setPendingMedia(media); setShowForm(true); }} />
              </>
            ) : (
              <span className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700">
                Configure Cloudinary to enable uploads
              </span>
            )}
          </div>
        }
      />

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {!cloudinaryConfigured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="font-bold text-amber-800">Cloudinary not configured</p>
          <p className="mt-1 text-sm text-amber-700">
            Add <code className="font-mono text-xs">CLOUDINARY_CLOUD_NAME</code>, <code className="font-mono text-xs">CLOUDINARY_API_KEY</code>, and <code className="font-mono text-xs">CLOUDINARY_API_SECRET</code> to your <code className="font-mono text-xs">backend/.dev.vars</code> file to enable media uploads.
          </p>
        </div>
      )}

      {showForm && pendingMedia && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy-900">Save gallery item</h2>
            <button onClick={() => { setShowForm(false); setPendingMedia(null); }} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button>
          </div>
          <div className="mb-4">
            {pendingMedia.type === "image" ? (
              <img src={pendingMedia.secureUrl} alt="Uploaded" className="h-32 rounded-xl object-cover" />
            ) : (
              <video src={pendingMedia.secureUrl} controls className="h-32 rounded-xl" />
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-bold text-navy-700">Title *<input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
            <label className="text-sm font-bold text-navy-700">Alt text<input value={form.altText} onChange={(e) => setForm((f) => ({ ...f, altText: e.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
            <label className="text-sm font-bold text-navy-700">Location<input value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
            <label className="text-sm font-bold text-navy-700">Category<select value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value || null }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500"><option value="">Other / uncategorized</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            <label className="text-sm font-bold text-navy-700">Status<select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500"><option value="draft">Draft</option><option value="published">Published</option></select></label>
            <label className="text-sm font-bold text-navy-700">Display order<input type="number" min="0" value={form.displayOrder} onChange={(e) => setForm((f) => ({ ...f, displayOrder: Number(e.target.value) || 0 }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" /></label>
            <fieldset className="text-sm font-bold text-navy-700 md:col-span-2"><legend>Website placement</legend><div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">{PLACEMENTS.map((placement) => <label key={placement} className="flex items-center gap-1.5 text-xs font-medium text-navy-600"><input type="checkbox" checked={form.placements.includes(placement)} onChange={(e) => setForm((f) => ({ ...f, placements: e.target.checked ? [...f.placements, placement] : f.placements.filter((value) => value !== placement) }))} />{placement}</label>)}</div></fieldset>
            <label className="text-sm font-bold text-navy-700 md:col-span-2">Description<textarea value={form.shortDescription} onChange={(e) => setForm((f) => ({ ...f, shortDescription: e.target.value }))} rows={2} className="mt-2 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-500" /></label>
          </div>
          <div className="mt-4 flex gap-3">
            <button onClick={handleSaveItem} disabled={saving || !form.title} className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-70">{saving ? "Saving…" : "Save to gallery"}</button>
            <button onClick={() => { setShowForm(false); setPendingMedia(null); }} className="rounded-xl border px-5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">Cancel</button>
          </div>
        </section>
      )}

      <div className="flex gap-2 border-b border-navy-100 pb-0">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`border-b-2 px-4 pb-3 text-sm font-bold transition ${tab === t ? "border-orange-500 text-orange-600" : "border-transparent text-navy-500 hover:text-navy-800"}`}>{t}</button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-navy-500">Loading gallery…</div>
      ) : filtered.length === 0 ? (
        <EmptyState title="No items yet" description="Upload photos and videos using the buttons above." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-soft">
              {item.media?.type === "video" ? (
                <video src={item.media.secureUrl} className="aspect-[4/3] w-full object-cover" />
              ) : item.media?.secureUrl ? (
                <img src={item.media.secureUrl} alt={item.altText} className="aspect-[4/3] w-full object-cover" />
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center bg-navy-50"><Image size={32} className="text-navy-200" /></div>
              )}
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-navy-900">{item.title}</h3>
                  <StatusBadge status={item.status} />
                </div>
                {item.location && <p className="mt-1 text-xs text-navy-400">📍 {item.location}</p>}
                <div className="mt-3 flex gap-2">
                  <button onClick={() => togglePublish(item)} className="rounded-lg border px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-navy-50">{item.status === "published" ? "Unpublish" : "Publish"}</button>
                  <button onClick={() => handleDelete(item.id)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"><Trash2 size={13} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

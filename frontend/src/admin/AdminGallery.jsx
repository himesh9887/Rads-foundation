import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Trash2, Image, Upload, X, Pencil, ExternalLink } from "lucide-react";
import { PageHeader, EmptyState, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const TABS = ["All", "Photos", "Videos"];
const PLACEMENTS = ["gallery", "home", "about", "story", "education", "healthcare", "women-empowerment", "food-relief", "rural-development", "events", "programs"];

const EMPTY_FORM = {
  title: "",
  altText: "",
  shortDescription: "",
  location: "",
  status: "published",
  tags: [],
  featured: false,
  categoryId: "",
  placements: ["gallery"],
  displayOrder: 0,
};

function defaultTitleFromFile(fileName) {
  const base = String(fileName || "").replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ").trim();
  return base || "Gallery media";
}

function UploadButton({ type, uploadMode, maxBytes: configuredMaxBytes, onUploaded }) {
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
      const maxBytes = configuredMaxBytes || (type === "image" ? 10 * 1024 * 1024 : 25 * 1024 * 1024);
      const maxMb = Math.max(1, Math.round(maxBytes / (1024 * 1024)));
      if (!allowedTypes.includes(file.type)) {
        throw new Error(`Unsupported ${type} format. Use ${type === "image" ? "JPG, PNG, or WebP" : "MP4 or WebM"}.`);
      }
      if (file.size > maxBytes) {
        throw new Error(`${type === "image" ? "Images" : "Videos"} must be ${maxMb} MB or smaller.`);
      }

      let media;
      if (uploadMode === "local") {
        const form = new FormData();
        form.append("file", file);
        media = await adminApi.upload("local-upload", form);
      } else {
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
        media = await adminApi.create("media", {
          type: sigData.resourceType === "video" ? "video" : "image",
          cloudinaryPublicId: uploadData.public_id,
          // The Worker verifies this public ID with Cloudinary and derives all
          // storage metadata server-side; do not trust browser-provided URLs.
        });
      }

      onUploaded(media, file.name);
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

function GalleryMediaPreview({ item }) {
  const [broken, setBroken] = useState(false);

  if (item.media?.type === "video" && item.media?.secureUrl && !broken) {
    return (
      <video
        src={item.media.secureUrl}
        controls
        preload="metadata"
        onError={() => setBroken(true)}
        className="aspect-[4/3] w-full bg-black object-cover"
      />
    );
  }
  if (item.media?.secureUrl && !broken) {
    return (
      <img
        src={item.media.secureUrl}
        alt={item.altText || item.title}
        onError={() => setBroken(true)}
        className="aspect-[4/3] w-full object-cover"
      />
    );
  }
  return (
    <div className="flex aspect-[4/3] flex-col items-center justify-center gap-1 bg-navy-50 text-navy-300">
      <Image size={32} />
      {broken && <span className="text-xs font-medium text-navy-400">Media unavailable</span>}
    </div>
  );
}

export default function AdminGallery() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [tab, setTab] = useState("All");
  const [page] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [pendingMedia, setPendingMedia] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadMode, setUploadMode] = useState("local");
  const [uploadLimits, setUploadLimits] = useState({ maxImageBytes: 10 * 1024 * 1024, maxVideoBytes: 25 * 1024 * 1024 });
  const [categories, setCategories] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.list("gallery", { page, pageSize: 50 });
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

  useEffect(() => {
    adminApi.list("upload-config")
      .then((config) => {
        setUploadMode(config?.mode || "unconfigured");
        if (config?.maxImageBytes || config?.maxVideoBytes) {
          setUploadLimits({
            maxImageBytes: config.maxImageBytes || 10 * 1024 * 1024,
            maxVideoBytes: config.maxVideoBytes || 25 * 1024 * 1024,
          });
        }
      })
      .catch(() => setUploadMode("unconfigured"));
  }, []);

  function openNewItemForm(media, fileName) {
    setEditingId(null);
    setPendingMedia(media);
    setForm({
      ...EMPTY_FORM,
      title: defaultTitleFromFile(fileName),
    });
    setNotice("");
    setShowForm(true);
  }

  function openEditForm(item) {
    setEditingId(item.id);
    setPendingMedia(item.media || null);
    setForm({
      title: item.title || "",
      altText: item.altText || "",
      shortDescription: item.shortDescription || "",
      location: item.location || "",
      status: item.status || "published",
      tags: Array.isArray(item.tags) ? item.tags : [],
      featured: Boolean(item.featured),
      categoryId: item.categoryId || "",
      placements: Array.isArray(item.placements) && item.placements.length ? item.placements : ["gallery"],
      displayOrder: Number(item.displayOrder) || 0,
    });
    setNotice("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setPendingMedia(null);
    setForm(EMPTY_FORM);
  }

  async function handleSaveItem(e) {
    e?.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        altText: (form.altText || form.title).trim(),
        shortDescription: form.shortDescription.trim(),
        location: form.location.trim(),
        categoryId: form.categoryId || null,
      };
      if (editingId) {
        await adminApi.update("gallery", editingId, payload);
        setNotice("Gallery item updated.");
      } else {
        if (!pendingMedia) return;
        await adminApi.create("gallery", {
          ...payload,
          mediaId: pendingMedia.id,
        });
        setNotice(
          payload.status === "published"
            ? "Saved & published! It is now visible on the website Gallery page."
            : "Saved as draft."
        );
      }
      closeForm();
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this gallery item?")) return;
    setError("");
    try {
      await adminApi.remove("gallery", id);
      setNotice("Gallery item deleted.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function togglePublish(item) {
    setError("");
    try {
      await adminApi.update("gallery", item.id, {
        status: item.status === "published" ? "draft" : "published",
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const canUpload = uploadMode === "cloudinary" || uploadMode === "local";
  const filtered = tab === "All" ? items : items.filter((i) => (tab === "Photos" ? i.media?.type === "image" : i.media?.type === "video"));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gallery"
        description={`${total} media item${total === 1 ? "" : "s"} stored.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/gallery" className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">
              <ExternalLink size={15} /> View Website Gallery
            </Link>
            {canUpload ? (
              <>
                <UploadButton type="image" uploadMode={uploadMode} maxBytes={uploadLimits.maxImageBytes} onUploaded={openNewItemForm} />
                <UploadButton type="video" uploadMode={uploadMode} maxBytes={uploadLimits.maxVideoBytes} onUploaded={openNewItemForm} />
              </>
            ) : (
              <span className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700">
                Configure storage to enable uploads
              </span>
            )}
          </div>
        }
      />

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <span>{notice}</span>
          <Link to="/gallery" className="font-bold text-emerald-700 underline hover:text-emerald-900">
            Open Website Gallery →
          </Link>
        </div>
      )}

      {uploadMode === "unconfigured" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="font-bold text-amber-800">Media upload not configured</p>
          <p className="mt-1 text-sm text-amber-700">
            Add <code className="font-mono text-xs">CLOUDINARY_CLOUD_NAME</code>, <code className="font-mono text-xs">CLOUDINARY_API_KEY</code>, and <code className="font-mono text-xs">CLOUDINARY_API_SECRET</code> to your <code className="font-mono text-xs">backend/.dev.vars</code> file to enable media uploads.
          </p>
        </div>
      )}

      {showForm && (pendingMedia || editingId) && (
        <form onSubmit={handleSaveItem} className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy-900">{editingId ? "Edit gallery item" : "Save gallery item"}</h2>
            <button type="button" onClick={closeForm} className="rounded-lg p-2 text-navy-600 hover:bg-white"><X size={18} /></button>
          </div>
          {pendingMedia && (
            <div className="mb-4">
              {pendingMedia.type === "image" ? (
                <img src={pendingMedia.secureUrl} alt={form.altText || form.title || "Uploaded"} className="h-40 rounded-xl object-cover" />
              ) : (
                <video src={pendingMedia.secureUrl} controls className="h-40 rounded-xl bg-black" />
              )}
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-bold text-navy-700 md:col-span-2">
              Title *
              <input
                required
                placeholder="Enter a title for this photo or video"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500"
              />
            </label>
            <label className="text-sm font-bold text-navy-700 md:col-span-2">
              Text below photo / video (optional)
              <textarea
                placeholder="Write description or caption text to show below this photo/video..."
                value={form.shortDescription}
                onChange={(e) => setForm((f) => ({ ...f, shortDescription: e.target.value }))}
                rows={3}
                className="mt-2 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-500"
              />
            </label>
            <label className="text-sm font-bold text-navy-700">
              Category
              <select value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500">
                <option value="">Other / uncategorized</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-bold text-navy-700">
              Status
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500">
                <option value="published">Published (Visible on Website)</option>
                <option value="draft">Draft (Hidden from Website)</option>
              </select>
            </label>
            <label className="text-sm font-bold text-navy-700">
              Location
              <input value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
            </label>
            <label className="text-sm font-bold text-navy-700">
              Display order
              <input type="number" min="0" value={form.displayOrder} onChange={(e) => setForm((f) => ({ ...f, displayOrder: Number(e.target.value) || 0 }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
            </label>
            <label className="text-sm font-bold text-navy-700 md:col-span-2">
              Alt text (accessibility)
              <input value={form.altText} onChange={(e) => setForm((f) => ({ ...f, altText: e.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-orange-500" />
            </label>
            <fieldset className="text-sm font-bold text-navy-700 md:col-span-2">
              <legend>Website placement</legend>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                {PLACEMENTS.map((placement) => (
                  <label key={placement} className="flex items-center gap-1.5 text-xs font-medium text-navy-600">
                    <input
                      type="checkbox"
                      checked={form.placements.includes(placement)}
                      onChange={(e) => setForm((f) => ({
                        ...f,
                        placements: e.target.checked
                          ? [...f.placements, placement]
                          : f.placements.filter((value) => value !== placement),
                      }))}
                    />
                    {placement}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="mt-4 flex gap-3">
            <button type="submit" disabled={saving || !form.title.trim()} className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-70">
              {saving ? "Saving…" : editingId ? "Save changes" : "Save to gallery"}
            </button>
            <button type="button" onClick={closeForm} className="rounded-xl border px-5 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50">Cancel</button>
          </div>
        </form>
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
              <GalleryMediaPreview item={item} />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-navy-900">{item.title}</h3>
                  <StatusBadge status={item.status} />
                </div>
                {item.shortDescription && (
                  <p className="mt-1.5 text-sm text-navy-600 whitespace-pre-line">{item.shortDescription}</p>
                )}
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-navy-400">
                  {item.category?.name && <span>{item.category.name}</span>}
                  {item.location && <span>📍 {item.location}</span>}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => openEditForm(item)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-navy-50">
                    <Pencil size={12} /> Edit
                  </button>
                  <button type="button" onClick={() => togglePublish(item)} className="rounded-lg border px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-navy-50">
                    {item.status === "published" ? "Unpublish" : "Publish"}
                  </button>
                  <button type="button" onClick={() => handleDelete(item.id)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50" aria-label={`Delete ${item.title}`}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

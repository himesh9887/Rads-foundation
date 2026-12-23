import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BadgeCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { PageHeader, EmptyState, StatusBadge } from "./components/AdminUI";
import IdCardPreview from "../components/idcard/IdCardPreview";
import { adminApi } from "../services/adminApi";
import { compressImageFileToDataUrl, downloadIdCardPng } from "../utils/idCardDownload";

function getDefaultDates() {
  const now = new Date();
  const issueDate = now.toISOString().slice(0, 10);
  const next = new Date(now);
  next.setFullYear(next.getFullYear() + 1);
  next.setDate(next.getDate() - 1);
  return { issueDate, validUntil: next.toISOString().slice(0, 10) };
}

const MEMBER_TYPES = [
  "Volunteer",
  "Member",
  "Coordinator",
  "User",
  "Intern",
  "Trustee",
  "Donor",
  "Other",
];

const DESIGNATIONS = [
  "Field Volunteer",
  "Member",
  "Volunteer",
  "Coordinator",
  "District Coordinator",
  "Block President",
  "Treasurer",
  "Secretary",
  "Vice President",
  "President",
];

const BLOOD_GROUPS = ["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

function createEmptyForm() {
  const { issueDate, validUntil } = getDefaultDates();
  return {
    fullName: "",
    phone: "",
    address: "",
    memberType: "Volunteer",
    designation: "Member",
    experienceYears: "",
    workDetails: "",
    joiningDate: "",
    bloodGroup: "",
    mediaId: null,
    photoUrl: "",
    issueDate,
    validUntil,
    status: "draft",
  };
}

export default function AdminIdCards() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploadMode, setUploadMode] = useState("unconfigured");

  const [form, setForm] = useState(createEmptyForm);
  const [editingId, setEditingId] = useState(null);
  const [previewCard, setPreviewCard] = useState(null);
  const [side, setSide] = useState("front");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [generatedFlash, setGeneratedFlash] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await adminApi.list("id-cards", { page: 1, pageSize: 50, search });
      setItems(r.items || []);
      setTotal(r.total ?? (r.items || []).length);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    adminApi
      .list("upload-config")
      .then((cfg) => setUploadMode(cfg?.mode || "unconfigured"))
      .catch(() => setUploadMode("unconfigured"));
  }, []);

  const setField = (key) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  async function handlePhotoSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const allowed = ["image/jpeg", "image/png", "image/webp"];
      if (!allowed.includes(file.type)) {
        throw new Error("Please select a JPG, PNG, or WebP photo.");
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error("Photo must be smaller than 10 MB.");
      }

      if (uploadMode === "local") {
        const data = new FormData();
        data.append("file", file);
        const media = await adminApi.upload("local-upload", data);
        setForm((prev) => ({ ...prev, mediaId: media.id, photoUrl: media.secureUrl }));
      } else if (uploadMode === "cloudinary") {
        const sigData = await adminApi.create("upload-signature", { type: "image" });
        const data = new FormData();
        data.append("file", file);
        data.append("api_key", sigData.apiKey);
        data.append("timestamp", sigData.timestamp);
        data.append("signature", sigData.signature);
        data.append("folder", sigData.folder);
        const uploadRes = await fetch(
          `https://api.cloudinary.com/v1_1/${sigData.cloudName}/image/upload`,
          { method: "POST", body: data }
        );
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadData.error?.message || "Photo upload failed.");
        const media = await adminApi.create("media", {
          type: "image",
          cloudinaryPublicId: uploadData.public_id,
        });
        setForm((prev) => ({ ...prev, mediaId: media.id, photoUrl: media.secureUrl }));
      } else {
        // Fallback: compress cleanly in-browser to a compact JPEG data URL so it
        // works even on Render/Neon without Cloudinary credentials configured.
        const dataUrl = await compressImageFileToDataUrl(file, { maxSize: 480, quality: 0.82 });
        setForm((prev) => ({ ...prev, mediaId: null, photoUrl: dataUrl }));
      }
    } catch (err) {
      setError(err.message || "Could not process photo.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function validateForm() {
    if (form.fullName.trim().length < 2) {
      setError("Please enter the member's full name.");
      return false;
    }
    if (!/^[0-9+\-\s()]{7,30}$/.test(form.phone.trim())) {
      setError("Please enter a valid contact number.");
      return false;
    }
    if (form.address.trim().length < 5) {
      setError("Please enter the complete address.");
      return false;
    }
    return true;
  }

  function handleGenerate(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!validateForm()) return;
    const year = new Date().getFullYear();
    const estimatedCardNumber =
      previewCard?.cardNumber && editingId
        ? previewCard.cardNumber
        : `RADS-${year}-${String(total + 1).padStart(4, "0")}`;
    setPreviewCard({ ...form, cardNumber: estimatedCardNumber });
    setSide("front");
    setGeneratedFlash(true);
    setTimeout(() => setGeneratedFlash(false), 1200);
    setNotice("ID Card preview generated! Click 'Publish to Website' to save and display it publicly, or 'Download PNG' to save the image.");
  }

  async function saveCard(targetStatus) {
    setError("");
    setNotice("");
    if (!validateForm()) return;
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        memberType: form.memberType || "Volunteer",
        designation: form.designation.trim() || "Member",
        experienceYears: form.experienceYears.trim() || null,
        workDetails: form.workDetails.trim() || null,
        joiningDate: form.joiningDate || null,
        bloodGroup: form.bloodGroup || null,
        mediaId: form.mediaId || null,
        photoUrl: form.photoUrl || null,
        issueDate: form.issueDate,
        validUntil: form.validUntil || null,
        status: targetStatus,
      };
      const saved = editingId
        ? await adminApi.update("id-cards", editingId, payload)
        : await adminApi.create("id-cards", payload);

      setPreviewCard(saved);
      setEditingId(saved.id);
      setForm((prev) => ({ ...prev, status: saved.status }));
      setNotice(
        targetStatus === "published"
          ? `ID Card ${saved.cardNumber} published! It is now visible on the website (/id-cards).`
          : `ID Card ${saved.cardNumber} saved as draft.`
      );
      await load();
    } catch (err) {
      setError(err.message || "Could not save ID card.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(card) {
    setError("");
    setNotice("");
    try {
      const nextStatus = card.status === "published" ? "draft" : "published";
      const updated = await adminApi.update("id-cards", card.id, { status: nextStatus });
      if (editingId === card.id) {
        setPreviewCard(updated);
        setForm((prev) => ({ ...prev, status: updated.status }));
      }
      setNotice(
        nextStatus === "published"
          ? `ID Card ${card.cardNumber} is now published on the website.`
          : `ID Card ${card.cardNumber} moved to draft (hidden from website).`
      );
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleEdit(card) {
    setEditingId(card.id);
    setForm({
      fullName: card.fullName || "",
      phone: card.phone || "",
      address: card.address || "",
      memberType: card.memberType || "Volunteer",
      designation: card.designation || "Member",
      experienceYears: card.experienceYears || "",
      workDetails: card.workDetails || "",
      joiningDate: card.joiningDate || "",
      bloodGroup: card.bloodGroup || "",
      mediaId: card.mediaId || null,
      photoUrl: card.photoUrl || card.media?.secureUrl || "",
      issueDate: card.issueDate || getDefaultDates().issueDate,
      validUntil: card.validUntil || "",
      status: card.status || "draft",
    });
    setPreviewCard(card);
    setSide("front");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(card) {
    if (!confirm(`Delete ID card ${card.cardNumber} (${card.fullName})?`)) return;
    setError("");
    try {
      await adminApi.remove("id-cards", card.id);
      if (editingId === card.id) {
        setEditingId(null);
        setForm(createEmptyForm());
        setPreviewCard(null);
      }
      setNotice(`ID Card ${card.cardNumber} deleted.`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleReset() {
    setEditingId(null);
    setForm(createEmptyForm());
    setPreviewCard(null);
    setError("");
    setNotice("");
  }

  async function handleDownload(targetCard, targetSide) {
    setDownloading(true);
    setError("");
    try {
      await downloadIdCardPng(targetCard, targetSide);
    } catch (err) {
      setError(err.message || "Download failed.");
    } finally {
      setDownloading(false);
    }
  }

  const activePreview = {
    ...(previewCard || {}),
    ...form,
    cardNumber: previewCard?.cardNumber || `RADS-${new Date().getFullYear()}-${String(total + 1).padStart(4, "0")}`,
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="ID Card Generator"
        description="Create official RADS member ID cards with photo, name, contact number & address. Publish to show on the website and download anytime."
        action={
          <Link
            to="/id-cards"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-4 py-2.5 text-sm font-bold text-navy-700 shadow-soft hover:bg-navy-50"
          >
            <ExternalLink size={15} /> View Website ID Cards
          </Link>
        }
      />

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
            {notice}
          </span>
          <Link to="/id-cards" className="font-bold text-emerald-700 underline hover:text-emerald-900">
            Open Website ID Cards →
          </Link>
        </div>
      )}

      {/* Generator Studio */}
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        {/* Left: Form */}
        <section className="rounded-3xl border border-navy-100 bg-white p-5 shadow-card sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-navy-900">
                {editingId ? `Editing ${previewCard?.cardNumber || "ID Card"}` : "Create New ID Card"}
              </h2>
              <p className="mt-0.5 text-xs text-navy-500">
                Fill member details and click <strong className="text-navy-700">Generate ID Card</strong> to preview, then publish to website.
              </p>
            </div>
            {(editingId || form.fullName || form.photoUrl) && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 px-3 py-1.5 text-xs font-bold text-navy-600 hover:bg-navy-50"
              >
                <RotateCcw size={13} /> New Card
              </button>
            )}
          </div>

          <form onSubmit={handleGenerate} className="grid gap-4 sm:grid-cols-2">
            {/* Photo Upload */}
            <div className="sm:col-span-2">
              <p className="text-sm font-bold text-navy-700">Member Photo</p>
              <div className="mt-2 flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-navy-200 bg-navy-50/40 p-4">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white bg-white shadow-soft">
                  {form.photoUrl ? (
                    <>
                      <img src={form.photoUrl} alt="Member preview" className="h-full w-full object-cover object-top" />
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, mediaId: null, photoUrl: "" }))}
                        aria-label="Remove photo"
                        className="absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow"
                      >
                        <X size={12} />
                      </button>
                    </>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-bold text-navy-400">
                      Photo
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-navy-800 ${
                      uploading ? "opacity-60 cursor-not-allowed" : ""
                    }`}
                  >
                    <Upload size={14} />
                    {uploading ? "Processing…" : form.photoUrl ? "Change Photo" : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoSelect}
                      disabled={uploading}
                      className="sr-only"
                    />
                  </label>
                  <p className="mt-1.5 text-[11px] text-navy-500">
                    JPG, PNG, or WebP passport-style photo. Automatically resized &amp; cropped cleanly.
                  </p>
                </div>
              </div>
            </div>

            <label className="text-sm font-bold text-navy-700">
              Full Name *
              <input
                required
                placeholder="e.g. Rajesh Kumar"
                value={form.fullName}
                onChange={setField("fullName")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
              />
            </label>

            <label className="text-sm font-bold text-navy-700">
              Contact / Mobile Number *
              <input
                required
                type="tel"
                placeholder="e.g. +91 98765 43210"
                value={form.phone}
                onChange={setField("phone")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
              />
            </label>

            <label className="text-sm font-bold text-navy-700 sm:col-span-2">
              Full Address *
              <textarea
                required
                rows={2}
                placeholder="e.g. Village Chawandi Kalan, Post Titarka, Tehsil Tijara, District Khairthal-Tijara, Rajasthan - 301411"
                value={form.address}
                onChange={setField("address")}
                className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
              />
            </label>

            <label className="text-sm font-bold text-navy-700">
              Member Type *
              <select
                value={form.memberType}
                onChange={setField("memberType")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
              >
                {MEMBER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-bold text-navy-700">
              Position / Designation
              <input
                list="rads-designations"
                placeholder="e.g. District Coordinator"
                value={form.designation}
                onChange={setField("designation")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
              />
              <datalist id="rads-designations">
                {DESIGNATIONS.map((role) => (
                  <option key={role} value={role} />
                ))}
              </datalist>
            </label>

            <label className="text-sm font-bold text-navy-700">
              Years of Experience
              <input
                placeholder="e.g. 3 Years / Since 2022"
                value={form.experienceYears}
                onChange={setField("experienceYears")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
              />
            </label>

            <label className="text-sm font-bold text-navy-700">
              Joining Date (optional)
              <input
                type="date"
                value={form.joiningDate}
                onChange={setField("joiningDate")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
              />
            </label>

            <label className="text-sm font-bold text-navy-700 sm:col-span-2">
              What Work They Do / Responsibility
              <textarea
                rows={2}
                placeholder="e.g. Blood donation camps, rural education support, food relief coordination"
                value={form.workDetails}
                onChange={setField("workDetails")}
                className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
              />
            </label>

            <label className="text-sm font-bold text-navy-700">
              Blood Group (optional)
              <select
                value={form.bloodGroup}
                onChange={setField("bloodGroup")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg || "none"} value={bg}>
                    {bg || "Not specified"}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-bold text-navy-700">
              Issue Date
              <input
                type="date"
                value={form.issueDate}
                onChange={setField("issueDate")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
              />
            </label>

            <label className="text-sm font-bold text-navy-700">
              Valid Until
              <input
                type="date"
                value={form.validUntil}
                onChange={setField("validUntil")}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
              />
            </label>

            {/* Actions */}
            <div className="sm:col-span-2 mt-2 flex flex-wrap gap-2.5 border-t border-navy-100 pt-4">
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-900 px-5 text-sm font-bold text-white shadow-soft transition hover:bg-navy-800"
              >
                <Sparkles size={16} /> Generate ID Card
              </button>
              <button
                type="button"
                disabled={saving || uploading}
                onClick={() => saveCard("draft")}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-navy-200 bg-white px-4 text-sm font-bold text-navy-700 transition hover:bg-navy-50 disabled:opacity-60"
              >
                Save as Draft
              </button>
              <button
                type="button"
                disabled={saving || uploading}
                onClick={() => saveCard("published")}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-bold text-white shadow-soft transition hover:bg-orange-600 disabled:opacity-60"
              >
                <Globe size={16} /> {saving ? "Publishing…" : editingId ? "Update & Publish" : "Publish to Website"}
              </button>
            </div>
          </form>
        </section>

        {/* Right: Live Preview Studio */}
        <section className="flex flex-col items-center rounded-3xl border border-navy-100 bg-gradient-to-b from-navy-50/70 to-white p-5 shadow-card sm:p-7">
          <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BadgeCheck size={18} className="text-orange-500" />
              <h2 className="font-display text-lg font-extrabold text-navy-900">Live Preview</h2>
            </div>
            <div className="inline-flex rounded-xl border border-navy-200 bg-white p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setSide("front")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  side === "front" ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50"
                }`}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => setSide("back")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  side === "back" ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50"
                }`}
              >
                Back
              </button>
            </div>
          </div>

          <div
            className={`w-full transition-transform duration-300 ${
              generatedFlash ? "scale-[1.03] ring-4 ring-orange-400/40 rounded-[28px]" : ""
            }`}
          >
            <IdCardPreview card={activePreview} side={side} />
          </div>

          <div className="mt-5 flex w-full max-w-[356px] flex-wrap justify-center gap-2">
            <button
              type="button"
              disabled={downloading}
              onClick={() => handleDownload(activePreview, "front")}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-soft hover:bg-emerald-700 disabled:opacity-60"
            >
              <Download size={14} /> {downloading ? "Preparing…" : "Download Front"}
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={() => handleDownload(activePreview, "back")}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-xs font-bold text-navy-700 hover:bg-navy-50 disabled:opacity-60"
            >
              <Download size={14} /> Download Back
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-xs font-bold text-navy-700 hover:bg-navy-50"
              aria-label="Print ID Card"
            >
              <Printer size={14} /> Print
            </button>
          </div>
        </section>
      </div>

      {/* Saved ID Cards List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-navy-900">
              Saved ID Cards ({total})
            </h2>
            <p className="text-xs text-navy-500">
              Published cards appear automatically on the public <Link to="/id-cards" className="font-semibold text-orange-600 hover:underline">/id-cards</Link> page.
            </p>
          </div>
          <label className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
            <input
              type="search"
              placeholder="Search name, ID no, phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-10 rounded-xl border border-navy-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-orange-500"
            />
          </label>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-navy-500">Loading ID cards…</div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No ID cards generated yet"
            description="Fill out the form above and click 'Publish to Website' to issue the first RADS ID card."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-soft">
            <table className="min-w-[760px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">ID Number</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Address</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((card) => (
                  <tr key={card.id} className="border-t border-navy-100 hover:bg-navy-50/40">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-navy-200 bg-navy-50">
                          {card.photoUrl ? (
                            <img src={card.photoUrl} alt={card.fullName} className="h-full w-full object-cover object-top" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs font-extrabold text-navy-500">
                              {String(card.fullName || "ID").slice(0, 2).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-navy-900">{card.fullName}</p>
                          <p className="text-xs text-navy-500">
                            <span className="font-semibold text-emerald-700">{card.memberType || "Volunteer"}</span> · {card.designation || "Member"}
                            {card.experienceYears ? ` · ${card.experienceYears}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-navy-800">{card.cardNumber}</td>
                    <td className="px-5 py-3.5 text-navy-700">{card.phone}</td>
                    <td className="max-w-[240px] truncate px-5 py-3.5 text-navy-600" title={card.address}>
                      {card.address}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={card.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(card)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                            card.status === "published"
                              ? "border-navy-200 text-navy-700 hover:bg-navy-50"
                              : "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {card.status === "published" ? "Unpublish" : "Publish"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(card)}
                          title="Preview"
                          className="rounded-lg p-2 text-navy-600 hover:bg-navy-50"
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(card, "front")}
                          title="Download PNG"
                          className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50"
                        >
                          <Download size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(card)}
                          title="Edit"
                          className="rounded-lg p-2 text-navy-600 hover:bg-navy-50"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(card)}
                          title="Delete"
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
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

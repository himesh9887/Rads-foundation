import { useState } from "react";
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  MessageCircle,
  Printer,
  Search,
  Send,
} from "lucide-react";
import SEO from "../components/common/SEO";
import PageHero from "../components/ui/PageHero";
import Container from "../components/ui/Container";
import { apiRequest } from "../services/apiClient";
import { CONTACT, FOUNDATION } from "../utils/constants";

const PURPOSES = [
  "Donation Discussion",
  "General Meeting",
  "Volunteer / Membership",
  "CSR / Partnership",
  "Blood / Health Camp Request",
  "Official Letter / Proposal",
  "Help / Community Support",
];

const TIME_SLOTS = [
  "10:00 AM - 11:00 AM",
  "11:00 AM - 12:00 PM",
  "12:00 PM - 01:00 PM",
  "02:00 PM - 03:00 PM",
  "03:00 PM - 04:00 PM",
  "04:00 PM - 05:30 PM",
];

const STATUS_BADGE = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-blue-50 text-blue-700 border-blue-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
};

const EMPTY_FORM = {
  purpose: "Donation Discussion",
  fullName: "",
  phone: "",
  email: "",
  address: "",
  preferredDate: "",
  preferredTime: TIME_SLOTS[0],
  subject: "",
  message: "",
};

export default function Appointments() {
  const [tab, setTab] = useState("appointment"); // "appointment" | "letter" | "track"
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(null);

  const [trackRef, setTrackRef] = useState("");
  const [trackResult, setTrackResult] = useState(null);
  const [tracking, setTracking] = useState(false);
  const [trackError, setTrackError] = useState("");

  const setField = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        requestType: tab === "letter" ? "letter" : "appointment",
        purpose: form.purpose,
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        preferredDate: tab === "appointment" ? form.preferredDate || null : null,
        preferredTime: tab === "appointment" ? form.preferredTime || null : null,
        subject: form.subject.trim(),
        message: form.message.trim(),
      };
      const record = await apiRequest("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setConfirmation(record);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err.message || "Could not submit your request. Please check your details.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTrack(e) {
    e.preventDefault();
    if (!trackRef.trim()) return;
    setTracking(true);
    setTrackError("");
    setTrackResult(null);
    try {
      const res = await apiRequest(`/api/appointments/track/${encodeURIComponent(trackRef.trim())}`);
      setTrackResult(res);
    } catch (err) {
      setTrackError(err.message || "No record found for this reference number.");
    } finally {
      setTracking(false);
    }
  }

  function whatsappShareText(record) {
    const typeLabel = record.requestType === "letter" ? "Official Letter" : "Appointment Request";
    const lines = [
      `Namaste RADS Foundation,`,
      `I submitted a ${typeLabel} on radsfoundation.com.`,
      `Reference No: ${record.referenceNumber}`,
      `Name: ${record.fullName}`,
      `Purpose: ${record.purpose}`,
      record.preferredDate ? `Preferred Date: ${record.preferredDate} (${record.preferredTime || ""})` : null,
      `Subject: ${record.subject}`,
    ].filter(Boolean);
    return `https://wa.me/919461827693?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  return (
    <>
      <SEO
        title="Book Appointment & Send Official Letter"
        description="Book a meeting or donation consultation appointment, or submit an official letter/proposal directly to Rural Area Development Society (RADS)."
        path="/appointments"
      />
      <PageHero
        breadcrumb="Home / Appointments & Letters"
        eyebrow="Direct Office Desk"
        title="Book Appointment & Send Letter"
        description="Schedule a meeting with RADS leadership for donations, volunteering, partnerships, or submit an official letter/application directly online."
      />

      <section className="py-14 sm:py-20">
        <Container>
          {/* Mode Tabs */}
          <div className="mx-auto mb-8 flex max-w-2xl flex-wrap justify-center gap-2 rounded-2xl border border-navy-100 bg-white p-2 shadow-soft">
            {[
              { id: "appointment", label: "Book Appointment", icon: CalendarCheck },
              { id: "letter", label: "Send Official Letter", icon: FileText },
              { id: "track", label: "Track Status", icon: Search },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setError("");
                  setConfirmation(null);
                }}
                className={`inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
                  tab === id
                    ? "bg-navy-900 text-white shadow-soft"
                    : "text-navy-600 hover:bg-navy-50"
                }`}
              >
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>

          {/* TRACK TAB */}
          {tab === "track" ? (
            <div className="mx-auto max-w-2xl rounded-3xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
              <h2 className="font-display text-2xl font-extrabold text-navy-900">
                Track Appointment / Letter Status
              </h2>
              <p className="mt-1 text-sm text-navy-500">
                Enter your reference number (e.g. <span className="font-mono font-bold text-navy-700">RADS-APT-2026-0001</span>).
              </p>

              <form onSubmit={handleTrack} className="mt-5 flex flex-col gap-3 sm:flex-row">
                <input
                  required
                  value={trackRef}
                  onChange={(e) => setTrackRef(e.target.value)}
                  placeholder="Enter Reference Number"
                  className="min-h-12 flex-1 rounded-xl border border-navy-200 bg-white px-4 font-mono text-sm outline-none focus:border-orange-500"
                />
                <button
                  disabled={tracking}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-60"
                >
                  <Search size={16} /> {tracking ? "Checking…" : "Check Status"}
                </button>
              </form>

              {trackError && (
                <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
                  {trackError}
                </p>
              )}

              {trackResult && (
                <div className="mt-6 rounded-2xl border border-navy-100 bg-navy-50/50 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm font-extrabold text-navy-900">
                      {trackResult.referenceNumber}
                    </span>
                    <span className={`rounded-full border px-3 py-1 text-xs font-extrabold uppercase ${STATUS_BADGE[trackResult.status] || STATUS_BADGE.pending}`}>
                      {trackResult.status}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-navy-900">{trackResult.subject}</p>
                  <div className="grid gap-2 text-xs text-navy-600 sm:grid-cols-2">
                    <p><strong>Name:</strong> {trackResult.fullName}</p>
                    <p><strong>Purpose:</strong> {trackResult.purpose}</p>
                    {trackResult.preferredDate && (
                      <p><strong>Preferred Date:</strong> {trackResult.preferredDate}</p>
                    )}
                    {trackResult.preferredTime && (
                      <p><strong>Time Slot:</strong> {trackResult.preferredTime}</p>
                    )}
                  </div>
                  {trackResult.adminNotes && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                        Office Reply
                      </p>
                      <p className="mt-1">{trackResult.adminNotes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : confirmation ? (
            /* CONFIRMATION SLIP */
            <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-200 bg-white p-6 shadow-lifted sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <CheckCircle2 size={26} />
                </span>
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-navy-900">
                    {confirmation.requestType === "letter"
                      ? "Official Letter Received"
                      : "Appointment Request Submitted"}
                  </h2>
                  <p className="text-xs font-semibold text-emerald-700">
                    {FOUNDATION.name} · {FOUNDATION.registrationNo}
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-navy-100 bg-navy-50/50 p-5 text-sm space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-200/70 pb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-navy-500">
                    Reference Number
                  </span>
                  <span className="font-mono text-base font-extrabold text-orange-600">
                    {confirmation.referenceNumber}
                  </span>
                </div>
                <p><strong>Name:</strong> {confirmation.fullName}</p>
                <p><strong>Phone:</strong> {confirmation.phone}</p>
                <p><strong>Purpose:</strong> {confirmation.purpose}</p>
                {confirmation.preferredDate && (
                  <p>
                    <strong>Requested Slot:</strong> {confirmation.preferredDate}{" "}
                    {confirmation.preferredTime ? `(${confirmation.preferredTime})` : ""}
                  </p>
                )}
                <p><strong>Subject:</strong> {confirmation.subject}</p>
                <p className="whitespace-pre-wrap rounded-xl bg-white p-3 text-xs text-navy-700 border border-navy-100">
                  {confirmation.message}
                </p>
              </div>

              <p className="mt-4 text-xs text-navy-500">
                Please save your reference number to track confirmation &amp; reply under the{" "}
                <strong>Track Status</strong> tab.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href={whatsappShareText(confirmation)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  <MessageCircle size={16} /> Notify on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-4 py-2.5 text-sm font-bold text-navy-700 hover:bg-navy-50"
                >
                  <Printer size={16} /> Print Slip
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmation(null)}
                  className="inline-flex items-center gap-2 rounded-xl border border-navy-200 px-4 py-2.5 text-sm font-bold text-navy-600 hover:bg-navy-50"
                >
                  Submit Another
                </button>
              </div>
            </div>
          ) : (
            /* APPOINTMENT / LETTER FORM */
            <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
              <form
                onSubmit={handleSubmit}
                className="rounded-3xl border border-navy-100 bg-white p-6 shadow-card sm:p-8 grid gap-4 sm:grid-cols-2"
              >
                <div className="sm:col-span-2 mb-1">
                  <h2 className="font-display text-2xl font-extrabold text-navy-900">
                    {tab === "letter" ? "Send an Official Letter" : "Book an Appointment"}
                  </h2>
                  <p className="mt-1 text-sm text-navy-500">
                    {tab === "letter"
                      ? "Write your formal letter, request, proposal, or donation inquiry below."
                      : "Choose your preferred date & time to meet the RADS Foundation team."}
                  </p>
                </div>

                {error && (
                  <p role="alert" className="sm:col-span-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
                    {error}
                  </p>
                )}

                <label className="text-sm font-bold text-navy-700">
                  Full Name *
                  <input
                    required
                    value={form.fullName}
                    onChange={setField("fullName")}
                    placeholder="Your full name"
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
                  />
                </label>

                <label className="text-sm font-bold text-navy-700">
                  Mobile Number *
                  <input
                    required
                    type="tel"
                    value={form.phone}
                    onChange={setField("phone")}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
                  />
                </label>

                <label className="text-sm font-bold text-navy-700">
                  Email Address (optional)
                  <input
                    type="email"
                    value={form.email}
                    onChange={setField("email")}
                    placeholder="you@example.com"
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
                  />
                </label>

                <label className="text-sm font-bold text-navy-700">
                  Purpose *
                  <select
                    value={form.purpose}
                    onChange={setField("purpose")}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
                  >
                    {PURPOSES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>

                {tab === "appointment" && (
                  <>
                    <label className="text-sm font-bold text-navy-700">
                      Preferred Date *
                      <input
                        required
                        type="date"
                        min={new Date().toISOString().slice(0, 10)}
                        value={form.preferredDate}
                        onChange={setField("preferredDate")}
                        className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
                      />
                    </label>

                    <label className="text-sm font-bold text-navy-700">
                      Preferred Time Slot
                      <select
                        value={form.preferredTime}
                        onChange={setField("preferredTime")}
                        className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
                      >
                        {TIME_SLOTS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}

                <label className="text-sm font-bold text-navy-700 sm:col-span-2">
                  Address / Village / City (optional)
                  <input
                    value={form.address}
                    onChange={setField("address")}
                    placeholder="Your village, city, or organization address"
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
                  />
                </label>

                <label className="text-sm font-bold text-navy-700 sm:col-span-2">
                  Subject *
                  <input
                    required
                    value={form.subject}
                    onChange={setField("subject")}
                    placeholder={
                      tab === "letter"
                        ? "e.g. Proposal for Rural Health Camp / Official Letter"
                        : "e.g. Meeting regarding donation or volunteering"
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-navy-200 bg-white px-3.5 text-sm outline-none focus:border-orange-500"
                  />
                </label>

                <label className="text-sm font-bold text-navy-700 sm:col-span-2">
                  {tab === "letter" ? "Full Letter Content *" : "Meeting Details / Message *"}
                  <textarea
                    required
                    rows={tab === "letter" ? 7 : 4}
                    value={form.message}
                    onChange={setField("message")}
                    placeholder={
                      tab === "letter"
                        ? "Write your full official letter here..."
                        : "Briefly tell us what you would like to discuss..."
                    }
                    className="mt-1.5 w-full rounded-xl border border-navy-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
                  />
                </label>

                <div className="sm:col-span-2 pt-2">
                  <button
                    disabled={submitting}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 text-sm font-bold text-white shadow-soft transition hover:bg-orange-600 disabled:opacity-60"
                  >
                    <Send size={16} />
                    {submitting
                      ? "Submitting…"
                      : tab === "letter"
                        ? "Send Official Letter"
                        : "Confirm Appointment Request"}
                  </button>
                </div>
              </form>

              <aside className="space-y-5">
                <div className="rounded-3xl bg-navy-900 p-6 text-white shadow-card sm:p-7">
                  <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-amber-300">
                    Registered Office
                  </p>
                  <h3 className="mt-2 font-display text-xl font-extrabold">
                    {FOUNDATION.name}
                  </h3>
                  <p className="mt-1 text-xs font-mono text-navy-300">
                    REG: {FOUNDATION.registrationNo}
                  </p>
                  <div className="mt-5 space-y-3 text-sm text-navy-200">
                    <p>{CONTACT.address}</p>
                    <p className="flex items-center gap-2 font-semibold text-white">
                      <Clock size={16} className="text-orange-400" /> {CONTACT.officeHours}
                    </p>
                    <p className="flex items-center gap-2 font-semibold text-white">
                      <Mail size={16} className="text-orange-400" /> {CONTACT.email}
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, CheckCircle2, FileText, Mail, MessageCircle, Phone, Search, Trash2, X } from "lucide-react";
import { PageHeader, EmptyState } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

const STATUS_STYLE = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-blue-50 text-blue-700 border-blue-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
};

export default function AdminAppointments() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await adminApi.list("appointments", {
        page: 1,
        pageSize: 50,
        search,
        type: typeFilter,
        status: statusFilter,
      });
      setItems(r.items || []);
      setTotal(r.total ?? (r.items || []).length);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStatus(record, status, notes = record.adminNotes || "") {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await adminApi.update("appointments", record.id, {
        status,
        adminNotes: notes.trim() || null,
      });
      setSelected(updated);
      setNotice(`${record.referenceNumber} updated to "${status}".`);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(record) {
    if (!confirm(`Delete ${record.referenceNumber} from ${record.fullName}?`)) return;
    setError("");
    try {
      await adminApi.remove("appointments", record.id);
      if (selected?.id === record.id) setSelected(null);
      setNotice(`Deleted ${record.referenceNumber}.`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const pendingCount = items.filter((i) => i.status === "pending").length;
  const letterCount = items.filter((i) => i.requestType === "letter").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appointments & Letters"
        description="Manage meeting bookings, donation consultations, and official letters submitted from the website."
      />

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-navy-100 bg-white p-4 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-wider text-navy-400">Total Requests</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-navy-900">{total}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Pending Review</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-amber-900">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Official Letters</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-blue-900">{letterCount}</p>
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {notice && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 size={16} /> {notice}
        </p>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <label className="relative flex-1 min-w-[220px]">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, reference no, phone, subject…"
            className="min-h-10 w-full rounded-xl border border-navy-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-orange-500"
          />
        </label>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="min-h-10 rounded-xl border border-navy-200 bg-white px-3 text-sm outline-none focus:border-orange-500"
        >
          <option value="">All Types</option>
          <option value="appointment">Appointments</option>
          <option value="letter">Official Letters</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-10 rounded-xl border border-navy-200 bg-white px-3 text-sm outline-none focus:border-orange-500"
        >
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-navy-500">Loading requests…</div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No appointments or letters yet"
          description="Submissions from /appointments on the website will appear here automatically."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-soft">
          <table className="min-w-[780px] w-full text-left text-sm">
            <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
              <tr>
                <th className="px-5 py-3">Ref &amp; Type</th>
                <th className="px-5 py-3">Applicant</th>
                <th className="px-5 py-3">Subject &amp; Purpose</th>
                <th className="px-5 py-3">Requested Date</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-navy-100 hover:bg-navy-50/40">
                  <td className="px-5 py-3.5">
                    <p className="font-mono text-xs font-extrabold text-navy-900">{item.referenceNumber}</p>
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-navy-500">
                      {item.requestType === "letter" ? <FileText size={12} className="text-blue-600" /> : <CalendarCheck size={12} className="text-orange-600" />}
                      {item.requestType === "letter" ? "Letter" : "Appointment"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-navy-900">{item.fullName}</p>
                    <p className="text-xs text-navy-500">{item.phone}</p>
                  </td>
                  <td className="px-5 py-3.5 max-w-[260px]">
                    <p className="truncate font-semibold text-navy-800">{item.subject}</p>
                    <p className="text-xs text-navy-500">{item.purpose}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-navy-600">
                    {item.preferredDate ? `${item.preferredDate} ${item.preferredTime || ""}` : "—"}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${STATUS_STYLE[item.status] || STATUS_STYLE.pending}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(item);
                          setAdminNotes(item.adminNotes || "");
                        }}
                        className="rounded-lg border border-navy-200 px-3 py-1 text-xs font-bold text-navy-700 hover:bg-navy-50"
                      >
                        View / Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                        aria-label={`Delete ${item.referenceNumber}`}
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

      {/* Detail / Reply Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-lifted"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-2 text-navy-500 hover:bg-navy-100"
            >
              <X size={18} />
            </button>

            <p className="font-mono text-xs font-extrabold text-orange-600">{selected.referenceNumber}</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-navy-900">{selected.subject}</h2>
            <p className="mt-1 text-xs font-semibold text-navy-500">
              {selected.requestType === "letter" ? "Official Letter" : "Appointment Booking"} · {selected.purpose}
            </p>

            <div className="mt-4 grid gap-2 rounded-2xl border border-navy-100 bg-navy-50/60 p-4 text-xs text-navy-700 sm:grid-cols-2">
              <p><strong>Name:</strong> {selected.fullName}</p>
              <p className="flex items-center gap-1"><Phone size={12} /> {selected.phone}</p>
              {selected.email && <p className="flex items-center gap-1"><Mail size={12} /> {selected.email}</p>}
              {selected.preferredDate && (
                <p><strong>Slot:</strong> {selected.preferredDate} ({selected.preferredTime || "Any"})</p>
              )}
              {selected.address && <p className="sm:col-span-2"><strong>Address:</strong> {selected.address}</p>}
            </div>

            <div className="mt-4 rounded-2xl border border-navy-100 bg-white p-4 text-sm leading-relaxed text-navy-800 whitespace-pre-wrap">
              {selected.message}
            </div>

            <label className="mt-4 block text-sm font-bold text-navy-700">
              Office Reply / Confirmation Note (visible to user via Track Status)
              <textarea
                rows={3}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="e.g. Confirmed for 11:00 AM at Chawandi Kalan office. Please bring ID proof."
                className="mt-1.5 w-full rounded-xl border border-navy-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
              />
            </label>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                disabled={saving}
                onClick={() => updateStatus(selected, "confirmed", adminNotes)}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                Confirm
              </button>
              <button
                disabled={saving}
                onClick={() => updateStatus(selected, "completed", adminNotes)}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                Mark Completed
              </button>
              <button
                disabled={saving}
                onClick={() => updateStatus(selected, "cancelled", adminNotes)}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                Cancel
              </button>
              {selected.phone && (
                <a
                  href={`https://wa.me/${selected.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                    `Namaste ${selected.fullName}, regarding your RADS ${selected.requestType} (${selected.referenceNumber}): ${adminNotes || "We have received your request."}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  <MessageCircle size={14} /> Reply on WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

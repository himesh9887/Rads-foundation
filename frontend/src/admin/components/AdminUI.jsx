import { AlertCircle, FileWarning, Search } from "lucide-react";

export function DemoNotice({ className = "" }) {
  return (
    <div className={`flex gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800 ${className}`}>
      <FileWarning className="mt-0.5 shrink-0" size={18} />
      <p><strong>Frontend prototype:</strong> all values below are clearly labelled demo data. Nothing is saved to a server or treated as a real donation.</p>
    </div>
  );
}

export function PageHeader({ eyebrow = "RADS ADMIN", title, description, action }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">{eyebrow}</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-navy-900 sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-navy-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const TONES = {
  verified: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  captured: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  successful: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  failed: "bg-red-50 text-red-700 ring-red-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
  refunded: "bg-violet-50 text-violet-700 ring-violet-200",
  published: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  draft: "bg-amber-50 text-amber-700 ring-amber-200",
  archived: "bg-navy-50 text-navy-600 ring-navy-200",
  new: "bg-blue-50 text-blue-700 ring-blue-200",
  in_progress: "bg-amber-50 text-amber-700 ring-amber-200",
  "in progress": "bg-amber-50 text-amber-700 ring-amber-200",
  resolved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

export function StatusBadge({ status }) {
  const raw = String(status || "unknown");
  const key = raw.toLowerCase();
  const label = raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${TONES[key] || "bg-navy-50 text-navy-600 ring-navy-200"}`}>{label}</span>;
}

export function EmptyState({ title = "Nothing to show", description = "Try changing your filters or add an item when the backend is connected." }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-navy-200 bg-navy-50/40 px-6 py-14 text-center">
      <AlertCircle className="text-navy-400" size={30} />
      <h2 className="mt-3 text-base font-bold text-navy-800">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-navy-500">{description}</p>
    </div>
  );
}

export function SearchField({ value, onChange, placeholder = "Search" }) {
  return (
    <label className="relative block min-w-0 flex-1 sm:max-w-xs">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" size={17} />
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="min-h-11 w-full rounded-xl border bg-white py-2 pl-10 pr-3 text-sm text-navy-800 outline-none transition focus:border-orange-500" />
    </label>
  );
}

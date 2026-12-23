import { Link } from "react-router-dom";

export default function AdminBrand({ compact = false, dark = false }) {
  return (
    <Link to="/admin/dashboard" className="flex items-center gap-3" aria-label="RADS admin dashboard">
      <img
        src="/logo.png"
        alt="RADS Foundation logo"
        className="h-11 w-11 shrink-0 object-contain drop-shadow-sm"
      />
      {!compact && (
        <span className="leading-none">
          <span className={`block font-display text-lg font-extrabold tracking-tight ${dark ? "text-navy-900" : "text-white"}`}>
            RADS
          </span>
          <span className={`mt-1 block text-[10px] font-bold uppercase tracking-[0.16em] ${dark ? "text-navy-500" : "text-navy-300"}`}>
            Admin Console
          </span>
        </span>
      )}
    </Link>
  );
}

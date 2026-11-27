import { HeartHandshake } from "lucide-react";
import { Link } from "react-router-dom";

export default function AdminBrand({ compact = false }) {
  return (
    <Link to="/admin/dashboard" className="flex items-center gap-3" aria-label="RADS admin dashboard">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-white shadow-soft">
        <HeartHandshake size={21} />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block font-display text-lg font-extrabold tracking-tight text-white">RADS</span>
          <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.16em] text-navy-300">Admin Console</span>
        </span>
      )}
    </Link>
  );
}

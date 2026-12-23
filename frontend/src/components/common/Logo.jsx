import { Link } from "react-router-dom";

/**
 * Official RADS Foundation brand mark rendered site-wide.
 */
export default function Logo({ light = false, compact = false, className = "" }) {
  return (
    <Link
      to="/"
      className={`group flex shrink-0 items-center gap-2.5 whitespace-nowrap ${className}`}
      aria-label="Rural Area Development Society — Home"
    >
      <img
        src="/logo.png"
        alt="Rural Area Development Society (RADS) official logo"
        className="h-10 w-10 shrink-0 object-contain drop-shadow-sm transition-transform group-hover:scale-105 sm:h-11 sm:w-11"
      />
      <span className="flex flex-col leading-none">
        <span
          className={`text-lg font-extrabold tracking-tight ${
            light ? "text-white" : "text-navy-900"
          }`}
        >
          RADS
        </span>
        {!compact && (
          <span
            className={`hidden whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.11em] sm:block ${
              light ? "text-navy-200" : "text-navy-500"
            }`}
          >
            Rural Area Dev. Society
          </span>
        )}
      </span>
    </Link>
  );
}

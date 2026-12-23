import { BadgeCheck, Droplet, Mail, MapPin, Phone, ShieldCheck, Globe, Calendar } from "lucide-react";
import { CONTACT, FOUNDATION } from "../../utils/constants";

function formatCardDate(value) {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "ID";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Deterministic compact barcode pattern rendered cleanly in SVG from the card number.
 */
function VerificationBarcode({ value = "RADS-2026-0001", className = "" }) {
  const str = String(value || "RADS-2026-0001");
  const bars = [];
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  let x = 2;
  for (let i = 0; i < 30; i += 1) {
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0;
    const width = (hash % 3) + 1;
    const draw = i === 0 || i === 1 || i === 28 || i === 29 || ((hash >>> 4) % 2 === 0);
    if (draw) {
      bars.push(<rect key={i} x={x} y={0} width={width} height={28} fill="#0B2545" rx={0.4} />);
    }
    x += width + 1.5;
  }
  return (
    <svg viewBox={`0 0 ${x + 2} 28`} className={className} aria-hidden="true">
      {bars}
    </svg>
  );
}

export default function IdCardPreview({
  card = {},
  side = "front",
  className = "",
  compact = false,
}) {
  const fullName = card.fullName || "Member Name";
  const phone = card.phone || "+91 XXXXX XXXXX";
  const address = card.address || "Village / Ward, Tehsil, District, State";
  const designation = card.designation || "Member";
  const bloodGroup = card.bloodGroup || "";
  const cardNumber = card.cardNumber || `RADS-${new Date().getFullYear()}-0001`;
  const issueDate = card.issueDate || new Date().toISOString().slice(0, 10);
  const validUntil = card.validUntil || "";
  const photoUrl = card.photoUrl || card.media?.secureUrl || "";

  const widthClass = compact ? "w-full max-w-[290px]" : "w-full max-w-[356px]";

  if (side === "back") {
    return (
      <div
        className={`relative mx-auto flex aspect-[638/1012] ${widthClass} flex-col overflow-hidden rounded-[24px] border border-navy-200/80 bg-white shadow-lifted select-none ${className}`}
      >
        {/* Tricolor Top Ribbon */}
        <div className="flex h-2 w-full shrink-0">
          <span className="flex-1 bg-[#F48220]" />
          <span className="flex-1 bg-white" />
          <span className="flex-1 bg-[#138808]" />
        </div>

        {/* Header */}
        <div className="relative flex flex-col items-center bg-gradient-to-br from-[#0B2545] via-[#10325C] to-[#0A1F3B] px-5 pb-5 pt-4 text-center text-white">
          <div className="mb-2.5 h-2.5 w-14 rounded-full bg-white/15 ring-1 ring-white/25" aria-hidden="true" />
          <img
            src="/logo.png"
            alt="RADS logo"
            className="h-14 w-14 object-contain drop-shadow"
          />
          <p className="mt-2 font-display text-[13px] font-extrabold uppercase tracking-[0.12em] text-white">
            {FOUNDATION.name}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold tracking-wider text-amber-300">
            {FOUNDATION.hindiTagline}
          </p>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col justify-between px-5 py-4 text-navy-800">
          <div>
            <div className="rounded-xl border border-orange-200/80 bg-orange-50/70 px-3 py-2 text-center">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-orange-700">
                Registration Number
              </p>
              <p className="mt-0.5 font-mono text-[11px] font-extrabold text-navy-900">
                {FOUNDATION.registrationNo}
              </p>
            </div>

            <div className="mt-3.5 space-y-2">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-navy-500">
                Terms &amp; Verification
              </p>
              <ul className="space-y-1.5 text-[10.5px] leading-snug text-navy-700">
                <li className="flex gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                  This card is the official property of Rural Area Development Society (RADS).
                </li>
                <li className="flex gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                  Non-transferable and valid only during active membership / volunteering period.
                </li>
                <li className="flex gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                  If found, please return to the registered office or contact the helpline below.
                </li>
              </ul>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-xl border border-navy-100 bg-navy-50/60 p-2.5 text-[10px]">
              <div>
                <p className="font-bold uppercase tracking-wider text-navy-400">Issued</p>
                <p className="mt-0.5 font-bold text-navy-900">{formatCardDate(issueDate)}</p>
              </div>
              <div>
                <p className="font-bold uppercase tracking-wider text-navy-400">Valid Thru</p>
                <p className="mt-0.5 font-bold text-navy-900">{validUntil ? formatCardDate(validUntil) : "Lifetime"}</p>
              </div>
            </div>

            <div className="mt-3.5 space-y-1.5 text-[10px] text-navy-700">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-navy-500">
                Registered Office
              </p>
              <p className="flex items-start gap-1.5 leading-snug">
                <MapPin size={12} className="mt-0.5 shrink-0 text-orange-500" />
                <span>{CONTACT.address}</span>
              </p>
              <p className="flex items-center gap-1.5 font-semibold">
                <Phone size={12} className="shrink-0 text-orange-500" />
                <span>{CONTACT.phone} / {CONTACT.secondaryPhone}</span>
              </p>
              <p className="flex items-center gap-1.5 font-semibold">
                <Mail size={12} className="shrink-0 text-orange-500" />
                <span>{CONTACT.email}</span>
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-col items-center border-t border-navy-100 pt-2.5">
            <VerificationBarcode value={cardNumber} className="h-7 w-40" />
            <p className="mt-1 font-mono text-[10px] font-extrabold tracking-[0.14em] text-navy-900">
              {cardNumber}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-center gap-1.5 bg-[#0B2545] px-4 py-2 text-[10px] font-bold tracking-wide text-white">
          <Globe size={11} className="text-amber-300" />
          <span>radsfoundation.com/id-cards</span>
        </div>
        <div className="flex h-1.5 w-full shrink-0">
          <span className="flex-1 bg-[#F48220]" />
          <span className="flex-1 bg-white" />
          <span className="flex-1 bg-[#138808]" />
        </div>
      </div>
    );
  }

  // FRONT SIDE
  return (
    <div
      className={`relative mx-auto flex aspect-[638/1012] ${widthClass} flex-col overflow-hidden rounded-[24px] border border-navy-200/80 bg-white shadow-lifted select-none ${className}`}
    >
      {/* Tricolor Top Ribbon */}
      <div className="flex h-2 w-full shrink-0">
        <span className="flex-1 bg-[#F48220]" />
        <span className="flex-1 bg-white" />
        <span className="flex-1 bg-[#138808]" />
      </div>

      {/* Navy Curved Header */}
      <div className="relative bg-gradient-to-br from-[#0B2545] via-[#113666] to-[#0A1F3B] px-4 pb-12 pt-3 text-center text-white">
        {/* Decorative soft radial circles */}
        <div
          className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-orange-400/15 blur-xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-emerald-400/15 blur-xl"
          aria-hidden="true"
        />

        {/* Lanyard slot */}
        <div className="mx-auto mb-2.5 h-2.5 w-14 rounded-full bg-white/15 ring-1 ring-white/25" aria-hidden="true" />

        <div className="relative flex items-center justify-center gap-2.5">
          <img
            src="/logo.png"
            alt="RADS official logo"
            className="h-12 w-12 shrink-0 object-contain drop-shadow-md"
          />
          <div className="text-left">
            <p className="font-display text-[12px] font-extrabold leading-tight tracking-wide text-white">
              RURAL AREA
              <br />
              DEVELOPMENT SOCIETY
            </p>
            <p className="mt-0.5 text-[9.5px] font-bold text-amber-300">
              {FOUNDATION.hindiTagline}
            </p>
          </div>
        </div>

        <div className="relative mt-2 inline-block rounded-full border border-amber-300/40 bg-white/10 px-2.5 py-0.5 text-[8px] font-bold tracking-[0.09em] text-amber-200">
          REG: {FOUNDATION.registrationNo}
        </div>

        {/* Smooth wave into white body */}
        <svg
          viewBox="0 0 360 36"
          preserveAspectRatio="none"
          className="absolute bottom-[-1px] left-0 h-8 w-full text-white"
          aria-hidden="true"
        >
          <path d="M0,18 C90,42 270,-4 360,20 L360,36 L0,36 Z" fill="currentColor" />
        </svg>
      </div>

      {/* Member Photo overlapping curve */}
      <div className="relative -mt-12 flex flex-col items-center px-4">
        <div className="rounded-full bg-gradient-to-tr from-[#F48220] via-amber-300 to-[#138808] p-[3.5px] shadow-lifted">
          <div className="h-[104px] w-[104px] overflow-hidden rounded-full border-[3px] border-white bg-navy-50">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={fullName}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-navy-100 to-orange-100 font-display text-2xl font-extrabold text-navy-700">
                {getInitials(fullName)}
              </div>
            )}
          </div>
        </div>

        {/* Verified chip */}
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-emerald-700 ring-1 ring-emerald-200">
          <BadgeCheck size={11} /> {designation}
        </span>

        {/* Name */}
        <h3 className="mt-1.5 line-clamp-2 text-center font-display text-[19px] font-extrabold leading-tight tracking-tight text-navy-900">
          {fullName}
        </h3>
      </div>

      {/* Structured Details */}
      <div className="mt-2.5 flex flex-1 flex-col justify-between px-4 pb-3">
        <div className="space-y-1.5 rounded-2xl border border-navy-100 bg-navy-50/55 p-3 text-[11px]">
          <div className="flex items-center justify-between border-b border-navy-100/90 pb-1.5">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-navy-400">
              ID Card No
            </span>
            <span className="font-mono text-[11.5px] font-extrabold text-[#0B2545]">
              {cardNumber}
            </span>
          </div>

          <div className="flex items-center gap-2 pt-0.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
              <Phone size={12} />
            </span>
            <div className="min-w-0">
              <p className="text-[8.5px] font-bold uppercase tracking-wider text-navy-400">Contact</p>
              <p className="truncate font-bold text-navy-900">{phone}</p>
            </div>
            {bloodGroup && (
              <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-50 px-2 py-1 text-[10px] font-extrabold text-red-700 ring-1 ring-red-200">
                <Droplet size={10} /> {bloodGroup}
              </span>
            )}
          </div>

          <div className="flex items-start gap-2 pt-0.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <MapPin size={12} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[8.5px] font-bold uppercase tracking-wider text-navy-400">Address</p>
              <p className="line-clamp-3 text-[10.5px] font-semibold leading-snug text-navy-800">
                {address}
              </p>
            </div>
          </div>

          {validUntil && (
            <div className="flex items-center gap-2 pt-0.5 text-[10px]">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-navy-100 text-navy-700">
                <Calendar size={12} />
              </span>
              <div>
                <p className="text-[8.5px] font-bold uppercase tracking-wider text-navy-400">Valid Thru</p>
                <p className="font-bold text-navy-900">{formatCardDate(validUntil)}</p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom signature & verification row */}
        <div className="mt-2.5 flex items-end justify-between px-1">
          <div className="flex flex-col items-start">
            <VerificationBarcode value={cardNumber} className="h-5 w-24" />
            <span className="mt-0.5 inline-flex items-center gap-1 text-[8.5px] font-bold uppercase tracking-wider text-navy-500">
              <ShieldCheck size={10} className="text-emerald-600" /> Verified Identity
            </span>
          </div>
          <div className="text-right">
            <div className="ml-auto h-5 w-20 border-b border-dashed border-navy-300" />
            <p className="mt-0.5 text-[8.5px] font-bold uppercase tracking-wider text-navy-500">
              Authorized Signatory
            </p>
          </div>
        </div>
      </div>

      {/* Footer Strip */}
      <div className="flex items-center justify-between bg-[#0B2545] px-4 py-2 text-[9.5px] font-semibold text-white">
        <span>{CONTACT.phone}</span>
        <span className="text-amber-300">radsfoundation.com</span>
      </div>
      <div className="flex h-1.5 w-full shrink-0">
        <span className="flex-1 bg-[#F48220]" />
        <span className="flex-1 bg-white" />
        <span className="flex-1 bg-[#138808]" />
      </div>
    </div>
  );
}

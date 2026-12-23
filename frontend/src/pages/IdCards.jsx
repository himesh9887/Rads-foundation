import { useCallback, useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { BadgeCheck, Briefcase, Clock, Download, Eye, IdCard, Printer, Search, ShieldCheck, X } from "lucide-react";
import SEO from "../components/common/SEO";
import PageHero from "../components/ui/PageHero";
import Container from "../components/ui/Container";
import IdCardPreview from "../components/idcard/IdCardPreview";
import { apiRequest } from "../services/apiClient";
import { downloadIdCardPng } from "../utils/idCardDownload";

export default function IdCards() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(searchParams.get("card") || "");
  const [typeFilter, setTypeFilter] = useState("All");
  const [selected, setSelected] = useState(null);
  const [modalSide, setModalSide] = useState("front");
  const [downloading, setDownloading] = useState(false);

  const loadCards = useCallback(async (searchTerm = "") => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ pageSize: "60" });
      if (searchTerm.trim()) qs.set("search", searchTerm.trim());
      const res = await apiRequest(`/api/public/id-cards?${qs.toString()}`);
      setCards(res.items || []);
    } catch (err) {
      setError(err.message || "Could not load ID cards right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const deepCard = searchParams.get("card");
    if (deepCard) {
      apiRequest(`/api/public/id-cards/${encodeURIComponent(deepCard)}`)
        .then((card) => {
          if (card?.id) {
            setSelected(card);
            setModalSide("front");
          }
        })
        .catch(() => {});
    }
    loadCards(deepCard || "");
  }, [loadCards, searchParams]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      setSearchParams({ card: trimmed });
    } else {
      setSearchParams({});
    }
    loadCards(trimmed);
  }

  async function handleDownload(card, side) {
    setDownloading(true);
    try {
      await downloadIdCardPng(card, side);
    } finally {
      setDownloading(false);
    }
  }

  const memberTypes = ["All", "Volunteer", "Member", "Coordinator", "User", "Intern", "Trustee", "Donor", "Other"];
  const visibleCards = typeFilter === "All"
    ? cards
    : cards.filter((c) => (c.memberType || "Volunteer").toLowerCase() === typeFilter.toLowerCase());

  return (
    <>
      <SEO
        title="Member ID Cards & Verification"
        description="View, verify, and download official published member & volunteer ID cards issued by Rural Area Development Society (RADS)."
        path="/id-cards"
      />

      <PageHero
        breadcrumb="Home / ID Cards"
        eyebrow="Verified Identity"
        title="Member & Volunteer ID Cards"
        description="Browse official ID cards issued and published by Rural Area Development Society (RADS). Search by name or ID number to verify and download."
      />

      <section className="py-14 sm:py-20">
        <Container>
          {/* Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto mb-10 flex max-w-2xl flex-col gap-3 rounded-2xl border border-navy-100 bg-white p-3 shadow-card sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by member name or ID number (e.g. RADS-2026-0001)"
                className="min-h-12 w-full rounded-xl border border-transparent bg-navy-50/60 pl-11 pr-4 text-sm font-medium text-navy-900 outline-none focus:border-orange-500 focus:bg-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 text-sm font-bold text-white shadow-soft transition hover:bg-orange-600"
            >
              <ShieldCheck size={17} /> Search &amp; Verify
            </button>
          </form>

          {error && (
            <div className="mx-auto mb-8 max-w-2xl rounded-xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Member Type Filter Pills */}
          <div className="mb-8 flex flex-wrap justify-center gap-2">
            {memberTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  typeFilter === type
                    ? "bg-navy-900 text-white shadow-soft"
                    : "border border-navy-200 bg-white text-navy-600 hover:border-orange-400 hover:text-navy-900"
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm font-medium text-navy-500">
              Loading verified ID cards…
            </div>
          ) : visibleCards.length === 0 ? (
            <div className="mx-auto max-w-xl rounded-3xl border border-dashed border-navy-200 bg-white p-10 text-center shadow-soft">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-500">
                <IdCard size={28} />
              </span>
              <h2 className="mt-4 font-display text-xl font-extrabold text-navy-900">
                {query.trim() ? "No matching ID card found" : "No ID cards published yet"}
              </h2>
              <p className="mt-2 text-sm text-navy-600">
                {query.trim()
                  ? "Please double-check the member name or ID number and try again."
                  : "Official member and volunteer ID cards will appear here once published from the RADS Admin Panel."}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {query.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSearchParams({});
                      loadCards("");
                    }}
                    className="rounded-xl border border-navy-200 px-4 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50"
                  >
                    Clear search
                  </button>
                )}
                <Link
                  to="/contact"
                  className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-bold text-white hover:bg-navy-800"
                >
                  Contact RADS Office
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {visibleCards.map((card) => (
                <article
                  key={card.id}
                  className="flex flex-col items-center rounded-3xl border border-navy-100 bg-white p-5 shadow-card transition hover:-translate-y-1 hover:shadow-lifted"
                >
                  <IdCardPreview card={card} compact />

                  <div className="mt-4 flex w-full max-w-[290px] items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">
                      <BadgeCheck size={13} /> {card.memberType || "Volunteer"}
                    </span>
                    <span className="font-mono font-bold text-navy-600">{card.cardNumber}</span>
                  </div>

                  {(card.designation || card.experienceYears || card.workDetails) && (
                    <div className="mt-2.5 w-full max-w-[290px] space-y-1 rounded-xl border border-navy-100 bg-navy-50/50 p-3 text-left text-xs text-navy-700">
                      <p className="font-bold text-navy-900">{card.designation || "Member"}</p>
                      {card.experienceYears && (
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
                          <Clock size={12} className="text-amber-600" /> Experience: {card.experienceYears}
                        </p>
                      )}
                      {card.workDetails && (
                        <p className="flex items-start gap-1.5 text-[11px] leading-snug text-navy-600">
                          <Briefcase size={12} className="mt-0.5 shrink-0 text-blue-600" />
                          <span className="line-clamp-2">{card.workDetails}</span>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mt-3 flex w-full max-w-[290px] gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(card);
                        setModalSide("front");
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-xs font-bold text-navy-800 transition hover:bg-navy-50"
                    >
                      <Eye size={14} /> View Card
                    </button>
                    <button
                      type="button"
                      disabled={downloading}
                      onClick={() => handleDownload(card, "front")}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-orange-500 px-3 py-2.5 text-xs font-bold text-white shadow-soft transition hover:bg-orange-600 disabled:opacity-60"
                    >
                      <Download size={14} /> Download
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* Full Front/Back Preview Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`ID Card ${selected.cardNumber}`}
          onClick={() => setSelected(null)}
        >
          <div
            className="relative max-h-[95vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-lifted sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close ID card preview"
              className="absolute right-4 top-4 rounded-full p-2 text-navy-500 hover:bg-navy-100"
            >
              <X size={20} />
            </button>

            <div className="mb-4 flex items-center gap-2 pr-8">
              <ShieldCheck size={20} className="text-emerald-600" />
              <div>
                <p className="text-sm font-extrabold text-navy-900">Verified RADS Identity</p>
                <p className="font-mono text-xs text-navy-500">{selected.cardNumber}</p>
              </div>
            </div>

            <div className="mb-4 flex justify-center">
              <div className="inline-flex rounded-xl border border-navy-200 bg-navy-50 p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setModalSide("front")}
                  className={`rounded-lg px-4 py-1.5 transition ${
                    modalSide === "front" ? "bg-navy-900 text-white" : "text-navy-600"
                  }`}
                >
                  Front Side
                </button>
                <button
                  type="button"
                  onClick={() => setModalSide("back")}
                  className={`rounded-lg px-4 py-1.5 transition ${
                    modalSide === "back" ? "bg-navy-900 text-white" : "text-navy-600"
                  }`}
                >
                  Back Side
                </button>
              </div>
            </div>

            <IdCardPreview card={selected} side={modalSide} />

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={downloading}
                onClick={() => handleDownload(selected, "front")}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Download size={14} /> Download Front
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={() => handleDownload(selected, "back")}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-xs font-bold text-navy-800 hover:bg-navy-50 disabled:opacity-60"
              >
                <Download size={14} /> Download Back
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-xs font-bold text-navy-800 hover:bg-navy-50"
              >
                <Printer size={14} /> Print
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

import { useEffect, useState } from "react";
import { Calendar, HeartHandshake, MapPin, Target } from "lucide-react";
import SEO from "../components/common/SEO";
import PageHero from "../components/ui/PageHero";
import Container from "../components/ui/Container";
import { apiRequest } from "../services/apiClient";
import { useDonationModal } from "../context/DonationModalContext";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "");

export default function Camps() {
  const [camps, setCamps] = useState([]);
  const [loading, setLoading] = useState(true);
  const { openDonationModal } = useDonationModal();

  useEffect(() => {
    apiRequest("/api/public/campaigns")
      .then((res) => setCamps(res.items || []))
      .catch(() => setCamps([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <SEO
        title="Active Donation Camps"
        description="Support active purpose-based donation camps run by Rural Area Development Society (RADS) for healthcare, food relief, education and rural welfare."
        path="/camps"
      />
      <PageHero
        breadcrumb="Home / Donation Camps"
        eyebrow="Live Fundraising Drives"
        title="Active Donation Camps"
        description="See every active camp, its exact purpose, fundraising goal, and progress. Contribute directly to support families in need."
      />

      <section className="py-14 sm:py-20">
        <Container>
          {loading ? (
            <div className="py-16 text-center text-sm font-medium text-navy-500">Loading active donation camps…</div>
          ) : camps.length === 0 ? (
            <div className="mx-auto max-w-xl rounded-3xl border border-dashed border-navy-200 bg-white p-10 text-center shadow-soft">
              <Target size={32} className="mx-auto text-orange-500" />
              <h2 className="mt-4 font-display text-xl font-extrabold text-navy-900">No active camps published yet</h2>
              <p className="mt-2 text-sm text-navy-600">
                Upcoming healthcare, food relief, and education donation camps will appear here once published from the RADS Admin Panel.
              </p>
              <button
                type="button"
                onClick={openDonationModal}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600"
              >
                <HeartHandshake size={16} /> Donate to General Fund
              </button>
            </div>
          ) : (
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {camps.map((camp) => {
                const target = Math.round((camp.targetPaise || 0) / 100);
                const raised = Math.round((camp.raisedPaise || 0) / 100);
                const pct = target > 0 ? Math.min(100, Math.round((raised / target) * 100)) : 0;
                return (
                  <article
                    key={camp.id}
                    className="flex flex-col overflow-hidden rounded-3xl border border-navy-100 bg-white shadow-card transition hover:-translate-y-1 hover:shadow-lifted"
                  >
                    {camp.coverImageUrl ? (
                      <img src={camp.coverImageUrl} alt={camp.title} className="h-48 w-full object-cover" />
                    ) : (
                      <div className="flex h-40 items-center justify-center bg-gradient-to-br from-navy-900 to-navy-700 text-amber-300">
                        <HeartHandshake size={44} />
                      </div>
                    )}

                    <div className="flex flex-1 flex-col p-6">
                      <div className="flex flex-wrap items-center gap-2">
                        {camp.category && (
                          <span className="rounded-full bg-orange-50 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-orange-700">
                            {camp.category}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-3 font-display text-xl font-extrabold text-navy-900">{camp.title}</h2>
                      {camp.purpose && (
                        <p className="mt-1 text-xs font-bold text-emerald-700">Purpose: {camp.purpose}</p>
                      )}
                      {camp.description && (
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-navy-600">{camp.description}</p>
                      )}

                      <div className="mt-4 space-y-1.5 text-xs text-navy-500">
                        {camp.location && (
                          <p className="flex items-center gap-1.5">
                            <MapPin size={13} className="text-orange-500" /> {camp.location}
                          </p>
                        )}
                        {(camp.startDate || camp.endDate) && (
                          <p className="flex items-center gap-1.5">
                            <Calendar size={13} className="text-orange-500" />
                            {fmtDate(camp.startDate)}{camp.endDate ? ` — ${fmtDate(camp.endDate)}` : ""}
                          </p>
                        )}
                      </div>

                      <div className="mt-5 rounded-2xl border border-navy-100 bg-navy-50/50 p-3.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-emerald-700">Raised: {money.format(raised)}</span>
                          <span className="text-navy-700">Goal: {money.format(target)}</span>
                        </div>
                        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-navy-100">
                          <div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-500" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="mt-1.5 text-right text-[11px] font-bold text-navy-500">{pct}% achieved</p>
                      </div>

                      <button
                        type="button"
                        onClick={openDonationModal}
                        className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-bold text-white shadow-soft transition hover:bg-orange-600"
                      >
                        <HeartHandshake size={16} /> Donate for this Camp
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Container>
      </section>
    </>
  );
}

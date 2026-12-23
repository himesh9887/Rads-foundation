import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, Briefcase, Clock, IdCard } from "lucide-react";
import SEO from "../components/common/SEO";
import PageHero from "../components/ui/PageHero";
import Container from "../components/ui/Container";
import TeamCard from "../components/about/TeamCard";
import DonationCTA from "../components/home/DonationCTA";
import { team } from "../data/team";
import { apiRequest } from "../services/apiClient";

export default function OurTeam() {
  const [members, setMembers] = useState([]);

  useEffect(() => {
    apiRequest("/api/public/id-cards?pageSize=40")
      .then((res) => setMembers(res.items || []))
      .catch(() => setMembers([]));
  }, []);

  return (
    <>
      <SEO
        title="Our Team"
        description="Meet the people leading RADS Foundation's programs across education, healthcare, women empowerment and rural development."
        path="/team"
      />
      <PageHero
        breadcrumb="Home / Our Team"
        eyebrow="The People Behind RADS"
        title="Meet Our Team"
        description="A dedicated team of program leaders, coordinators and volunteers driving our mission forward, every single day."
      />

      <section className="py-16 sm:py-20 lg:py-24">
        <Container>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((member, index) => (
              <TeamCard key={member.id} member={member} index={index} />
            ))}
          </div>

          {members.length > 0 && (
            <div className="mt-16 border-t border-navy-100 pt-14">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-orange-600">
                    Active Registered Members &amp; Volunteers
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-extrabold text-navy-900">
                    Field Team &amp; Volunteers
                  </h2>
                </div>
                <Link
                  to="/id-cards"
                  className="inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-4 py-2.5 text-sm font-bold text-navy-800 shadow-soft hover:bg-navy-50"
                >
                  <IdCard size={16} /> View All ID Cards
                </Link>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((m) => (
                  <article
                    key={m.id}
                    className="flex flex-col rounded-3xl border border-navy-100 bg-white p-6 shadow-card transition hover:-translate-y-1 hover:shadow-lifted"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-orange-200 bg-navy-50">
                        {m.photoUrl ? (
                          <img src={m.photoUrl} alt={m.fullName} className="h-full w-full object-cover object-top" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-display text-lg font-extrabold text-navy-600">
                            {String(m.fullName || "M").slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                          <BadgeCheck size={11} /> {m.memberType || "Volunteer"}
                        </span>
                        <h3 className="mt-1 truncate font-display text-lg font-extrabold text-navy-900">
                          {m.fullName}
                        </h3>
                        <p className="text-xs font-bold text-orange-600">{m.designation || "Member"}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex-1 space-y-2 border-t border-navy-100 pt-3.5 text-sm text-navy-600">
                      {m.experienceYears && (
                        <p className="flex items-center gap-2 text-xs font-semibold text-navy-800">
                          <Clock size={14} className="shrink-0 text-amber-600" />
                          <span>Experience: {m.experienceYears}</span>
                        </p>
                      )}
                      {m.workDetails && (
                        <p className="flex items-start gap-2 text-xs leading-relaxed text-navy-600">
                          <Briefcase size={14} className="mt-0.5 shrink-0 text-blue-600" />
                          <span>{m.workDetails}</span>
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between pt-2 text-xs">
                      <span className="font-mono font-bold text-navy-500">{m.cardNumber}</span>
                      <Link
                        to={`/id-cards?card=${encodeURIComponent(m.cardNumber)}`}
                        className="font-bold text-orange-600 hover:underline"
                      >
                        View ID Card →
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </Container>
      </section>

      <DonationCTA />
    </>
  );
}

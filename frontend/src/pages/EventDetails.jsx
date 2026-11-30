import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CalendarDays, MapPin, ArrowRight } from "lucide-react";
import SEO from "../components/common/SEO";
import PageHero from "../components/ui/PageHero";
import Container from "../components/ui/Container";
import Button from "../components/ui/Button";
import ThemedVisual from "../components/ui/ThemedVisual";
import Loader from "../components/ui/Loader";
import { getEventBySlug } from "../data/events";
import { useDonationModal } from "../context/DonationModalContext";
import { apiRequest } from "../services/apiClient";
import { mapPublicEvent } from "../utils/eventMapper";
import NotFound from "./NotFound";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default function EventDetails() {
  const { slug } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const { openDonationModal } = useDonationModal();

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    apiRequest(`/api/public/events/${encodeURIComponent(slug || "")}`)
      .then((data) => {
        if (!mounted) return;
        setEvent(mapPublicEvent(data));
      })
      .catch((err) => {
        if (!mounted) return;
        setEvent(err.status === 404 ? null : getEventBySlug(slug) || null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [slug]);

  if (loading) {
    return <Loader label="Loading event details" />;
  }

  if (!event) {
    return <NotFound />;
  }

  const parsedDate = event.date ? new Date(event.date) : null;
  const formattedDate = parsedDate && !Number.isNaN(parsedDate.getTime())
    ? dateFormatter.format(parsedDate)
    : "Date TBA";

  return (
    <>
      <SEO title={event.title} description={event.description} path={`/events/${event.slug}`} />
      <PageHero
        breadcrumb="Home / Events"
        eyebrow={event.status === "upcoming" ? "Upcoming Event" : "Past Event"}
        title={event.title}
        description={event.description}
      />

      <section className="py-16 sm:py-20 lg:py-24">
        <Container width="narrow">
          {event.mediaUrl ? (
            <img src={event.mediaUrl} alt={event.title} className="aspect-[16/9] w-full rounded-2xl object-cover" />
          ) : (
            <ThemedVisual
              theme={event.image?.theme || "community"}
              seed={event.image?.seed || 5}
              alt={event.title}
              className="aspect-[16/9] w-full"
              iconSize={72}
            />
          )}

          <div className="mt-6 flex flex-wrap gap-6 border-b border-navy-100 pb-6">
            <p className="flex items-center gap-2 text-sm font-bold text-navy-700">
              <CalendarDays size={18} className="text-orange-500" />
              {formattedDate}
            </p>
            <p className="flex items-center gap-2 text-sm font-bold text-navy-700">
              <MapPin size={18} className="text-orange-500" />
              {event.location}
            </p>
          </div>

          {event.details && (
            <p className="mt-6 text-base leading-relaxed text-navy-600 sm:text-lg whitespace-pre-line">
              {event.details}
            </p>
          )}

          {event.status === "upcoming" && (
            <div className="mt-10 flex flex-col items-center gap-4 rounded-3xl bg-navy-900 px-6 py-10 text-center">
              <h3 className="text-xl font-bold text-white sm:text-2xl">
                Support this initiative
              </h3>
              <p className="max-w-md text-sm text-navy-200">
                Help us make this event possible for the families who need it most.
              </p>
              <Button icon={ArrowRight} onClick={openDonationModal}>
                Donate Now
              </Button>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}

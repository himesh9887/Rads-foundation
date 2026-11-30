/**
 * Maps a public API `{ event, media }` payload to the UI shape expected by
 * EventCard, Events, EventDetails, and EventsPreview.
 */
export function mapPublicEvent({ event, media }) {
  const rawDate = event.eventAt || event.createdAt;
  const parsed = rawDate ? new Date(rawDate) : null;
  const isValidDate = parsed && !Number.isNaN(parsed.getTime());
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const timelineStatus = !isValidDate || parsed >= startOfToday ? "upcoming" : "past";

  const categoryLower = String(event.category || "").toLowerCase();
  const theme = categoryLower.includes("health")
    ? "healthcare"
    : categoryLower.includes("food") || categoryLower.includes("ration")
      ? "food"
      : categoryLower.includes("women")
        ? "women"
        : categoryLower.includes("edu") || categoryLower.includes("school")
          ? "education"
          : "community";

  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    date: isValidDate ? parsed.toISOString() : null,
    location: event.location || "Location TBA",
    category: event.category || "",
    status: timelineStatus,
    mediaUrl: media?.type === "image" ? media.secureUrl : null,
    image: { theme, seed: 5 },
    description: event.description || "",
    details: event.description || "",
  };
}

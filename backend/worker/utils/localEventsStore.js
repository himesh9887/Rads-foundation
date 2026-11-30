/**
 * Local Wrangler R2-backed events store for local development mode
 * when Neon DATABASE_URL is not configured. Never activated in production.
 */

import { throwError } from "./response.js";

const EVENTS_DB_KEY = "_db/events.json";
const MEDIA_DB_KEY = "_db/media.json";

async function readJsonList(bucket, key) {
  const obj = await bucket.get(key);
  if (!obj) return [];
  try {
    const data = await obj.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function writeJsonList(bucket, key, list) {
  await bucket.put(key, JSON.stringify(list), {
    httpMetadata: { contentType: "application/json" },
  });
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "event";
}

function uniqueSlug(baseSlug, existingEvents, excludeId = null) {
  const taken = new Set(
    existingEvents
      .filter((e) => e.id !== excludeId)
      .map((e) => e.slug)
  );
  if (!taken.has(baseSlug)) return baseSlug;
  let counter = 2;
  while (taken.has(`${baseSlug}-${counter}`)) {
    counter += 1;
  }
  return `${baseSlug}-${counter}`;
}

export async function listLocalEvents(
  env,
  { page = 1, pageSize = 20, publishedOnly = false, search = "" } = {}
) {
  const [eventsList, mediaList] = await Promise.all([
    readJsonList(env.LOCAL_MEDIA, EVENTS_DB_KEY),
    readJsonList(env.LOCAL_MEDIA, MEDIA_DB_KEY),
  ]);

  const mediaById = new Map(mediaList.map((m) => [m.id, m]));
  const needle = String(search || "").trim().toLowerCase();

  let filtered = eventsList;
  if (publishedOnly) {
    filtered = filtered.filter((e) => e.status === "published");
  }
  if (needle) {
    filtered = filtered.filter((e) => String(e.title || "").toLowerCase().includes(needle));
  }

  filtered = [...filtered].sort((a, b) => {
    const aTime = new Date(a.eventAt || a.createdAt).getTime();
    const bTime = new Date(b.eventAt || b.createdAt).getTime();
    return bTime - aTime;
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize).map((event) => ({
    event,
    media: event.mediaId ? mediaById.get(event.mediaId) || null : null,
  }));

  return { rows, total, page, pageSize };
}

export async function getLocalEventById(env, id) {
  const eventsList = await readJsonList(env.LOCAL_MEDIA, EVENTS_DB_KEY);
  const found = eventsList.find((e) => e.id === id);
  if (!found) throwError("Record not found.", 404, "NOT_FOUND");
  return found;
}

export async function getLocalEventBySlug(env, slug) {
  const [eventsList, mediaList] = await Promise.all([
    readJsonList(env.LOCAL_MEDIA, EVENTS_DB_KEY),
    readJsonList(env.LOCAL_MEDIA, MEDIA_DB_KEY),
  ]);
  const found = eventsList.find((e) => e.slug === slug && e.status === "published");
  if (!found) throwError("Event not found.", 404, "NOT_FOUND");
  const media = found.mediaId ? mediaList.find((m) => m.id === found.mediaId) || null : null;
  return { event: found, media };
}

export async function createLocalEvent(env, body) {
  const title = String(body.title || "").trim();
  if (!title) throwError("Event title is required.", 400);

  const eventsList = await readJsonList(env.LOCAL_MEDIA, EVENTS_DB_KEY);
  const slug = uniqueSlug(slugify(body.slug || title), eventsList);
  const status = ["draft", "published", "archived"].includes(body.status) ? body.status : "published";
  const now = new Date().toISOString();

  const record = {
    id: crypto.randomUUID(),
    title,
    slug,
    description: typeof body.description === "string" ? body.description.trim() : "",
    eventAt: body.eventAt || null,
    location: typeof body.location === "string" ? body.location.trim() : "",
    category: typeof body.category === "string" ? body.category.trim() : "",
    mediaId: body.mediaId || null,
    status,
    createdAt: now,
    updatedAt: now,
  };

  eventsList.unshift(record);
  await writeJsonList(env.LOCAL_MEDIA, EVENTS_DB_KEY, eventsList);
  return record;
}

export async function updateLocalEvent(env, id, body) {
  const eventsList = await readJsonList(env.LOCAL_MEDIA, EVENTS_DB_KEY);
  const index = eventsList.findIndex((e) => e.id === id);
  if (index === -1) throwError("Record not found.", 404, "NOT_FOUND");

  const current = eventsList[index];
  const next = { ...current };

  if (Object.hasOwn(body, "title")) {
    const title = String(body.title || "").trim();
    if (!title) throwError("Event title is required.", 400);
    next.title = title;
  }
  if (Object.hasOwn(body, "slug")) {
    next.slug = uniqueSlug(slugify(body.slug || next.title), eventsList, id);
  }
  if (Object.hasOwn(body, "description")) {
    next.description = typeof body.description === "string" ? body.description.trim() : "";
  }
  if (Object.hasOwn(body, "eventAt")) {
    next.eventAt = body.eventAt || null;
  }
  if (Object.hasOwn(body, "location")) {
    next.location = typeof body.location === "string" ? body.location.trim() : "";
  }
  if (Object.hasOwn(body, "category")) {
    next.category = typeof body.category === "string" ? body.category.trim() : "";
  }
  if (Object.hasOwn(body, "mediaId")) {
    next.mediaId = body.mediaId || null;
  }
  if (Object.hasOwn(body, "status") && ["draft", "published", "archived"].includes(body.status)) {
    next.status = body.status;
  }

  next.updatedAt = new Date().toISOString();
  eventsList[index] = next;
  await writeJsonList(env.LOCAL_MEDIA, EVENTS_DB_KEY, eventsList);
  return next;
}

export async function deleteLocalEvent(env, id) {
  const eventsList = await readJsonList(env.LOCAL_MEDIA, EVENTS_DB_KEY);
  const target = eventsList.find((e) => e.id === id);
  if (!target) throwError("Record not found.", 404, "NOT_FOUND");
  await writeJsonList(
    env.LOCAL_MEDIA,
    EVENTS_DB_KEY,
    eventsList.filter((e) => e.id !== id)
  );
}

export async function countPublishedLocalEvents(env) {
  const eventsList = await readJsonList(env.LOCAL_MEDIA, EVENTS_DB_KEY);
  return eventsList.filter((e) => e.status === "published").length;
}

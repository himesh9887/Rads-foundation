/**
 * Public data endpoints: /api/public/*
 * No authentication required. Only published content is exposed.
 */

import { and, asc, desc, eq, sql } from "drizzle-orm";
import {
  events,
  programs,
  galleryItems,
  galleryCategories,
  mediaAssets,
  websiteContent,
} from "../../server/db/schema.js";
import { db } from "../utils/db.js";
import { isDevelopment, isLocalFallbackMode } from "../utils/env.js";
import { listLocalGallery, serveLocalMediaResponse } from "../utils/localGalleryStore.js";
import { getLocalEventBySlug, listLocalEvents } from "../utils/localEventsStore.js";
import { json, methodNotAllowed, withErrors, throwError } from "../utils/response.js";
import { getQuery, getPathSegments, parsePagination } from "../utils/request.js";

export const handlePublic = withErrors(async (request, env, pathname) => {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);

  if (pathname.startsWith("/api/public/local-media/")) {
    if (!isDevelopment(env)) throwError("Media file not found.", 404, "NOT_FOUND");
    const key = pathname.replace("/api/public/local-media/", "");
    return serveLocalMediaResponse(request, env, key);
  }

  const url = new URL(request.url);
  const query = getQuery(url);
  const segments = getPathSegments(pathname, "/api/public/");
  const [resource, id] = segments;

  if (isLocalFallbackMode(env)) {
    if (resource === "gallery") {
      const { page, pageSize } = parsePagination(query);
      const { rows, categories } = await listLocalGallery(env, {
        page,
        pageSize,
        publishedOnly: true,
        categorySlug: query.category || "",
        typeFilter: query.type || "",
        placementFilter: query.placement || "",
      });
      return json(200, { items: rows, categories, page, pageSize });
    }
    if (resource === "events") {
      if (id) {
        return json(200, await getLocalEventBySlug(env, id));
      }
      const { page, pageSize } = parsePagination(query);
      const { rows } = await listLocalEvents(env, { page, pageSize, publishedOnly: true });
      return json(200, { items: rows });
    }
    if (resource === "programs" || resource === "content") {
      if (id) throwError("Not found.", 404, "NOT_FOUND");
      return json(200, { items: [] });
    }
    return json(404, { error: "NOT_FOUND", message: "Public endpoint not found." });
  }

  // GET /api/public/events
  if (resource === "events") {
    if (id) {
      const [event] = await db(env)
        .select({ event: events, media: mediaAssets })
        .from(events)
        .leftJoin(mediaAssets, eq(events.mediaId, mediaAssets.id))
        .where(and(eq(events.slug, id), eq(events.status, "published")))
        .limit(1);
      if (!event) throwError("Event not found.", 404, "NOT_FOUND");
      return json(200, event);
    }
    const { page, pageSize } = parsePagination(query);
    const items = await db(env)
      .select({ event: events, media: mediaAssets })
      .from(events)
      .leftJoin(mediaAssets, eq(events.mediaId, mediaAssets.id))
      .where(eq(events.status, "published"))
      .orderBy(desc(events.eventAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    return json(200, { items, page, pageSize });
  }

  // GET /api/public/programs
  if (resource === "programs") {
    if (id) {
      const [program] = await db(env)
        .select({ program: programs, media: mediaAssets })
        .from(programs)
        .leftJoin(mediaAssets, eq(programs.mediaId, mediaAssets.id))
        .where(and(eq(programs.slug, id), eq(programs.status, "published")))
        .limit(1);
      if (!program) throwError("Program not found.", 404, "NOT_FOUND");
      return json(200, program);
    }
    const items = await db(env)
      .select({ program: programs, media: mediaAssets })
      .from(programs)
      .leftJoin(mediaAssets, eq(programs.mediaId, mediaAssets.id))
      .where(eq(programs.status, "published"))
      .orderBy(asc(programs.displayOrder), desc(programs.createdAt));
    return json(200, { items });
  }

  // GET /api/public/gallery
  if (resource === "gallery") {
    const { page, pageSize } = parsePagination(query);
    const categoryFilter = query.category;
    const typeFilter = query.type; // 'image' or 'video'
    const placementFilter = query.placement;

    const conditions = [eq(galleryItems.status, "published")];
    if (categoryFilter) {
      const [cat] = await db(env)
        .select()
        .from(galleryCategories)
        .where(eq(galleryCategories.slug, categoryFilter))
        .limit(1);
      if (cat) conditions.push(eq(galleryItems.categoryId, cat.id));
    }
    if (placementFilter) conditions.push(sql`${galleryItems.placements} @> ${JSON.stringify([placementFilter])}::jsonb`);

    const whereClause = and(...conditions);
    const [items, categories] = await Promise.all([
      db(env)
        .select({ item: galleryItems, media: mediaAssets, category: galleryCategories })
        .from(galleryItems)
        .leftJoin(mediaAssets, eq(galleryItems.mediaId, mediaAssets.id))
        .leftJoin(galleryCategories, eq(galleryItems.categoryId, galleryCategories.id))
        .where(
          typeFilter
            ? and(whereClause, eq(mediaAssets.type, typeFilter))
            : whereClause
        )
        .orderBy(asc(galleryItems.displayOrder), desc(galleryItems.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db(env).select().from(galleryCategories).orderBy(asc(galleryCategories.name)),
    ]);

    return json(200, { items, categories, page, pageSize });
  }

  // GET /api/public/content?section=homepage
  if (resource === "content") {
    const section = query.section;
    const conditions = [eq(websiteContent.status, "published")];
    if (section) conditions.push(eq(websiteContent.section, section));
    const items = await db(env)
      .select()
      .from(websiteContent)
      .where(and(...conditions))
      .orderBy(asc(websiteContent.section), asc(websiteContent.contentKey));
    return json(200, { items });
  }

  return json(404, { error: "NOT_FOUND", message: "Public endpoint not found." });
});

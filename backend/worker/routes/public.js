/**
 * Public data endpoints: /api/public/*
 * No authentication required. Only published content is exposed.
 */

import { and, asc, desc, eq, sql } from "drizzle-orm";
import {
  campaigns,
  donations,
  events,
  expenses,
  programs,
  galleryItems,
  galleryCategories,
  idCards,
  mediaAssets,
  websiteContent,
} from "../../server/db/schema.js";
import { db } from "../utils/db.js";
import { isLocalFallbackMode } from "../utils/env.js";
import { listLocalGallery, serveLocalMediaResponse } from "../utils/localGalleryStore.js";
import { getLocalEventBySlug, listLocalEvents } from "../utils/localEventsStore.js";
import { getLocalIdCard, listLocalIdCards } from "../utils/localIdCardsStore.js";
import { json, methodNotAllowed, withErrors, throwError } from "../utils/response.js";
import { getQuery, getPathSegments, parsePagination } from "../utils/request.js";

export const handlePublic = withErrors(async (request, env, pathname) => {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);

  if (pathname.startsWith("/api/public/local-media/")) {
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
    if (resource === "programs" || resource === "content" || resource === "campaigns") {
      if (id) throwError("Not found.", 404, "NOT_FOUND");
      return json(200, { items: [] });
    }
    if (resource === "expenses") {
      return json(200, {
        items: [],
        summary: { totalExpensesPaise: 0, todayExpensesPaise: 0, monthExpensesPaise: 0, totalDonationsPaise: 0, balancePaise: 0, byCategory: [] },
      });
    }
    if (resource === "id-cards") {
      if (id) {
        return json(200, await getLocalIdCard(env, id, { publishedOnly: true }));
      }
      const { page, pageSize } = parsePagination(query);
      return json(200, await listLocalIdCards(env, { page, pageSize, publishedOnly: true, search: query.search || "" }));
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

  // GET /api/public/campaigns (published donation camps & campaigns)
  if (resource === "campaigns") {
    const items = await db(env)
      .select({ campaign: campaigns, media: mediaAssets })
      .from(campaigns)
      .leftJoin(mediaAssets, eq(campaigns.coverMediaId, mediaAssets.id))
      .where(eq(campaigns.status, "published"))
      .orderBy(asc(campaigns.displayOrder), desc(campaigns.createdAt));

    return json(200, {
      items: items.map(({ campaign, media }) => ({
        ...campaign,
        coverImageUrl: campaign.coverImageUrl || media?.secureUrl || null,
      })),
    });
  }

  // GET /api/public/expenses (published expense ledger + live financial transparency totals)
  if (resource === "expenses") {
    const { page, pageSize } = parsePagination(query);
    const categoryFilter = String(query.category || "").trim();
    const today = new Date().toISOString().slice(0, 10);
    const monthPrefix = `${today.slice(0, 7)}%`;

    const conditions = [eq(expenses.status, "published")];
    if (categoryFilter) conditions.push(eq(expenses.category, categoryFilter));
    const whereClause = and(...conditions);

    const [items, totalExpRow, todayExpRow, monthExpRow, totalDonRow, byCategory] = await Promise.all([
      db(env)
        .select()
        .from(expenses)
        .where(whereClause)
        .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db(env)
        .select({ amount: sql`coalesce(sum(${expenses.amountPaise}), 0)` })
        .from(expenses)
        .where(eq(expenses.status, "published")),
      db(env)
        .select({ amount: sql`coalesce(sum(${expenses.amountPaise}), 0)` })
        .from(expenses)
        .where(and(eq(expenses.status, "published"), eq(expenses.expenseDate, today))),
      db(env)
        .select({ amount: sql`coalesce(sum(${expenses.amountPaise}), 0)` })
        .from(expenses)
        .where(and(eq(expenses.status, "published"), sql`${expenses.expenseDate} ilike ${monthPrefix}`)),
      db(env)
        .select({ amount: sql`coalesce(sum(${donations.amountPaise}), 0)` })
        .from(donations)
        .where(eq(donations.status, "verified")),
      db(env)
        .select({
          category: expenses.category,
          totalPaise: sql`coalesce(sum(${expenses.amountPaise}), 0)`,
          count: sql`count(*)`,
        })
        .from(expenses)
        .where(eq(expenses.status, "published"))
        .groupBy(expenses.category),
    ]);

    const totalExpensesPaise = Number(totalExpRow[0]?.amount || 0);
    const totalDonationsPaise = Number(totalDonRow[0]?.amount || 0);

    return json(200, {
      items,
      page,
      pageSize,
      summary: {
        totalExpensesPaise,
        todayExpensesPaise: Number(todayExpRow[0]?.amount || 0),
        monthExpensesPaise: Number(monthExpRow[0]?.amount || 0),
        totalDonationsPaise,
        balancePaise: totalDonationsPaise - totalExpensesPaise,
        byCategory: byCategory
          .map((r) => ({
            category: r.category,
            totalPaise: Number(r.totalPaise || 0),
            count: Number(r.count || 0),
          }))
          .sort((a, b) => b.totalPaise - a.totalPaise),
      },
    });
  }

  // GET /api/public/id-cards (published only) or GET /api/public/id-cards/:cardNumberOrId
  if (resource === "id-cards") {
    if (id) {
      const needle = decodeURIComponent(id).trim();
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(needle);
      const matchClause = isUuid
        ? sql`(${idCards.id} = ${needle}::uuid or lower(${idCards.cardNumber}) = lower(${needle}))`
        : sql`lower(${idCards.cardNumber}) = lower(${needle})`;
      const [row] = await db(env)
        .select({ card: idCards, media: mediaAssets })
        .from(idCards)
        .leftJoin(mediaAssets, eq(idCards.mediaId, mediaAssets.id))
        .where(and(eq(idCards.status, "published"), matchClause))
        .limit(1);
      if (!row) throwError("Published ID card not found.", 404, "NOT_FOUND");
      return json(200, {
        ...row.card,
        photoUrl: row.card.photoUrl || row.media?.secureUrl || null,
      });
    }

    const { page, pageSize } = parsePagination(query);
    const search = String(query.search || "").trim().replace(/[%_]/g, "");
    const whereClause = search
      ? and(
          eq(idCards.status, "published"),
          sql`(${idCards.fullName} ilike ${`%${search}%`} or ${idCards.cardNumber} ilike ${`%${search}%`})`
        )
      : eq(idCards.status, "published");

    const rows = await db(env)
      .select({ card: idCards, media: mediaAssets })
      .from(idCards)
      .leftJoin(mediaAssets, eq(idCards.mediaId, mediaAssets.id))
      .where(whereClause)
      .orderBy(desc(idCards.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    return json(200, {
      items: rows.map(({ card, media }) => ({
        ...card,
        photoUrl: card.photoUrl || media?.secureUrl || null,
      })),
      page,
      pageSize,
    });
  }

  return json(404, { error: "NOT_FOUND", message: "Public endpoint not found." });
});

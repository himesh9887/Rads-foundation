/**
 * Admin route handler: /api/admin/*
 * All routes require authentication + CSRF for mutations.
 */

import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { getCloudinaryEnv, getUploadLimits, hasCloudinary, isLocalFallbackMode } from "../utils/env.js";
import {
  LOCAL_GALLERY_CATEGORIES,
  createLocalGalleryItem,
  createLocalMediaRecord,
  deleteLocalGalleryItem,
  getLocalDashboardStats,
  getLocalGalleryItem,
  listLocalGallery,
  saveUploadedFileToR2,
  updateLocalGalleryItem,
} from "../utils/localGalleryStore.js";
import {
  countPublishedLocalEvents,
  createLocalEvent,
  deleteLocalEvent,
  getLocalEventById,
  listLocalEvents,
  updateLocalEvent,
} from "../utils/localEventsStore.js";
import {
  getLocalPaymentsDashboardStats,
  listLocalDonations,
  listLocalDonors,
} from "../utils/localPaymentsStore.js";
import {
  createLocalIdCard,
  deleteLocalIdCard,
  getLocalIdCard,
  listLocalIdCards,
  updateLocalIdCard,
} from "../utils/localIdCardsStore.js";

async function sha1hex(message) {
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
import {
  activityLogs,
  adminUsers,
  appointments,
  campaigns,
  donors,
  donations,
  enquiries,
  enquiryNotes,
  donationNotes,
  events,
  expenses,
  galleryItems,
  galleryCategories,
  idCards,
  idCardSequences,
  mediaAssets,
  programs,
  websiteContent,
} from "../../server/db/schema.js";
import { db } from "../utils/db.js";
import { requireAdmin } from "../auth/session.js";
import { logActivity } from "../utils/activity.js";
import { json, methodNotAllowed, withErrors, throwError } from "../utils/response.js";
import { bodyJson, getQuery, getPathSegments, parsePagination } from "../utils/request.js";
import { appointmentUpdateSchema, donationSchema, expenseSchema, expenseUpdateSchema, idCardSchema, idCardUpdateSchema, parse } from "../utils/validation.js";

const resources = {
  appointments,
  campaigns,
  donors,
  donations,
  events,
  expenses,
  programs,
  enquiries,
  gallery: galleryItems,
  "gallery-categories": galleryCategories,
  "id-cards": idCards,
  content: websiteContent,
  media: mediaAssets,
  "activity-logs": activityLogs,
  "enquiry-notes": enquiryNotes,
  "donation-notes": donationNotes,
};

const writableFields = {
  campaigns: ["title", "slug", "description", "purpose", "location", "targetPaise", "raisedPaise", "category", "coverMediaId", "coverImageUrl", "startDate", "endDate", "status", "displayOrder"],
  expenses: ["title", "category", "amountPaise", "expenseDate", "paidTo", "paymentMode", "billNumber", "description", "receiptUrl", "status"],
  donors: ["fullName", "email", "mobile", "address", "city", "state", "pinCode", "consentAt"],
  events: ["title", "slug", "description", "eventAt", "location", "category", "mediaId", "status"],
  programs: ["title", "slug", "shortDescription", "description", "category", "mediaId", "status", "displayOrder"],
  enquiries: ["status"],
  "enquiry-notes": ["note"],
  "donation-notes": ["note"],
  gallery: ["mediaId", "categoryId", "title", "shortDescription", "fullDescription", "altText", "activityDate", "location", "tags", "placements", "featured", "status", "displayOrder"],
  "gallery-categories": ["name", "slug"],
  appointments: ["status", "adminNotes", "preferredDate", "preferredTime"],
  "id-cards": ["fullName", "phone", "address", "memberType", "designation", "experienceYears", "workDetails", "joiningDate", "bloodGroup", "mediaId", "photoUrl", "issueDate", "validUntil", "status"],
  content: ["section", "contentKey", "value", "status"],
  media: ["type", "cloudinaryPublicId", "secureUrl", "thumbnailUrl", "bytes", "mimeType", "durationSeconds"],
  donations: ["donorId", "campaignId", "paymentMethod", "paymentReference", "upiTransactionReference", "adminNotes"],
};

function safeFields(resource, body) {
  return Object.fromEntries(
    (writableFields[resource] || [])
      .filter((key) => Object.hasOwn(body, key))
      .map((key) => [key, body[key]])
  );
}

async function listResource(resource, query, envObj) {
  const table = resources[resource];
  if (!table) throwError("Unknown resource.", 400);
  const { page, pageSize } = parsePagination(query);

  // Gallery cards need their related asset and category. Returning only the
  // gallery_items row made every thumbnail appear missing in the admin UI.
  if (resource === "gallery") {
    const [rows, totalRow] = await Promise.all([
      db(envObj)
        .select({ item: galleryItems, media: mediaAssets, category: galleryCategories })
        .from(galleryItems)
        .leftJoin(mediaAssets, eq(galleryItems.mediaId, mediaAssets.id))
        .leftJoin(galleryCategories, eq(galleryItems.categoryId, galleryCategories.id))
        .orderBy(desc(galleryItems.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db(envObj).select({ total: count() }).from(galleryItems),
    ]);
    return { items: rows.map(({ item, media, category }) => ({ ...item, media, category })), page, pageSize, total: totalRow[0].total };
  }
  if (resource === "events") {
    const [rows, totalRow] = await Promise.all([
      db(envObj)
        .select({ event: events, media: mediaAssets })
        .from(events)
        .leftJoin(mediaAssets, eq(events.mediaId, mediaAssets.id))
        .orderBy(desc(events.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db(envObj).select({ total: count() }).from(events),
    ]);
    return { items: rows.map(({ event, media }) => ({ ...event, media })), page, pageSize, total: totalRow[0].total };
  }
  const search = String(query.search || "").trim().replace(/[%_]/g, "");
  const status = String(query.status || "").trim();

  if (resource === "expenses") {
    const categoryFilter = String(query.category || "").trim();
    const clauses = [];
    if (status) clauses.push(eq(expenses.status, status));
    if (categoryFilter) clauses.push(eq(expenses.category, categoryFilter));
    if (search) {
      clauses.push(
        or(
          ilike(expenses.title, `%${search}%`),
          ilike(expenses.paidTo, `%${search}%`),
          ilike(expenses.billNumber, `%${search}%`),
          ilike(expenses.category, `%${search}%`)
        )
      );
    }
    const where = clauses.length ? and(...clauses) : undefined;
    const today = new Date().toISOString().slice(0, 10);
    const monthPrefix = `${today.slice(0, 7)}%`;
    const [items, totalRow, sumAll, sumToday, sumMonth, byCategory] = await Promise.all([
      db(envObj).select().from(expenses).where(where).orderBy(desc(expenses.expenseDate), desc(expenses.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
      db(envObj).select({ total: count() }).from(expenses).where(where),
      db(envObj).select({ amount: sql`coalesce(sum(${expenses.amountPaise}), 0)` }).from(expenses),
      db(envObj).select({ amount: sql`coalesce(sum(${expenses.amountPaise}), 0)` }).from(expenses).where(eq(expenses.expenseDate, today)),
      db(envObj).select({ amount: sql`coalesce(sum(${expenses.amountPaise}), 0)` }).from(expenses).where(ilike(expenses.expenseDate, monthPrefix)),
      db(envObj).select({ category: expenses.category, totalPaise: sql`coalesce(sum(${expenses.amountPaise}), 0)`, count: count() }).from(expenses).groupBy(expenses.category),
    ]);
    return {
      items,
      page,
      pageSize,
      total: Number(totalRow[0]?.total || 0),
      summary: {
        totalPaise: Number(sumAll[0]?.amount || 0),
        todayPaise: Number(sumToday[0]?.amount || 0),
        monthPaise: Number(sumMonth[0]?.amount || 0),
        byCategory: byCategory.map((r) => ({ category: r.category, totalPaise: Number(r.totalPaise || 0), count: Number(r.count || 0) })),
      },
    };
  }

  if (resource === "appointments") {
    const typeFilter = String(query.type || "").trim();
    const clauses = [];
    if (status) clauses.push(eq(appointments.status, status));
    if (typeFilter === "appointment" || typeFilter === "letter") {
      clauses.push(eq(appointments.requestType, typeFilter));
    }
    if (search) {
      clauses.push(
        or(
          ilike(appointments.fullName, `%${search}%`),
          ilike(appointments.referenceNumber, `%${search}%`),
          ilike(appointments.phone, `%${search}%`),
          ilike(appointments.subject, `%${search}%`)
        )
      );
    }
    const where = clauses.length ? and(...clauses) : undefined;
    const [items, totalRow] = await Promise.all([
      db(envObj)
        .select()
        .from(appointments)
        .where(where)
        .orderBy(desc(appointments.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db(envObj).select({ total: count() }).from(appointments).where(where),
    ]);
    return { items, page, pageSize, total: Number(totalRow[0]?.total || 0) };
  }

  if (resource === "id-cards") {
    const where = search
      ? sql`(${idCards.fullName} ilike ${`%${search}%`} or ${idCards.cardNumber} ilike ${`%${search}%`} or ${idCards.phone} ilike ${`%${search}%`})`
      : undefined;
    const [rows, totalRow] = await Promise.all([
      db(envObj)
        .select({ card: idCards, media: mediaAssets })
        .from(idCards)
        .leftJoin(mediaAssets, eq(idCards.mediaId, mediaAssets.id))
        .where(where)
        .orderBy(desc(idCards.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db(envObj).select({ total: count() }).from(idCards).where(where),
    ]);
    return {
      items: rows.map(({ card, media }) => ({
        ...card,
        media,
        photoUrl: card.photoUrl || media?.secureUrl || null,
      })),
      page,
      pageSize,
      total: Number(totalRow[0]?.total || 0),
    };
  }

  if (resource === "donations") {
    const clauses = [];
    if (status) clauses.push(eq(donations.status, status));
    if (search) {
      clauses.push(
        or(
          ilike(donors.fullName, `%${search}%`),
          ilike(donors.email, `%${search}%`),
          ilike(donors.mobile, `%${search}%`),
          ilike(donations.paymentReference, `%${search}%`)
        )
      );
    }
    const where = clauses.length ? and(...clauses) : undefined;
    const [rows, totalRow] = await Promise.all([
      db(envObj)
        .select({ donation: donations, donor: donors })
        .from(donations)
        .leftJoin(donors, eq(donations.donorId, donors.id))
        .where(where)
        .orderBy(desc(donations.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db(envObj)
        .select({ total: count() })
        .from(donations)
        .leftJoin(donors, eq(donations.donorId, donors.id))
        .where(where),
    ]);
    return {
      items: rows.map(({ donation, donor }) => ({ ...donation, donor })),
      page,
      pageSize,
      total: Number(totalRow[0]?.total || 0),
    };
  }

  if (resource === "activity-logs") {
    const clauses = [];
    if (search) {
      clauses.push(
        or(
          ilike(activityLogs.action, `%${search}%`),
          ilike(activityLogs.entityType, `%${search}%`),
          ilike(adminUsers.loginId, `%${search}%`)
        )
      );
    }
    const where = clauses.length ? and(...clauses) : undefined;
    const [rows, totalRow] = await Promise.all([
      db(envObj)
        .select({ log: activityLogs, adminUser: adminUsers })
        .from(activityLogs)
        .leftJoin(adminUsers, eq(activityLogs.adminId, adminUsers.id))
        .where(where)
        .orderBy(desc(activityLogs.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db(envObj)
        .select({ total: count() })
        .from(activityLogs)
        .leftJoin(adminUsers, eq(activityLogs.adminId, adminUsers.id))
        .where(where),
    ]);
    return {
      items: rows.map(({ log, adminUser }) => ({ ...log, adminLoginId: adminUser?.loginId || null })),
      page,
      pageSize,
      total: Number(totalRow[0]?.total || 0),
    };
  }

  const clauses = [];
  if (status && table.status) clauses.push(eq(table.status, status));
  const titleColumn = table.title || table.fullName || table.name || table.action;
  if (search && titleColumn) {
    clauses.push(
      resource === "enquiries"
        ? or(ilike(enquiries.name, `%${search}%`), ilike(enquiries.email, `%${search}%`), ilike(enquiries.subject, `%${search}%`))
        : ilike(titleColumn, `%${search}%`)
    );
  }
  const where = clauses.length ? and(...clauses) : undefined;

  const [items, totalRow] = await Promise.all([
    db(envObj).select().from(table).where(where).orderBy(desc(table.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
    db(envObj).select({ total: count() }).from(table).where(where),
  ]);

  return { items, page, pageSize, total: Number(totalRow[0]?.total || 0) };
}

async function verifyCloudinaryAsset(envObj, type, publicId) {
  const config = getCloudinaryEnv(envObj);
  const expectedFolder = `rads/${type}s/`;
  if (!publicId.startsWith(expectedFolder)) {
    throwError("The uploaded asset is outside the RADS media folder.", 400, "INVALID_MEDIA_ASSET");
  }
  const credentials = btoa(`${config.cloudinary.apiKey}:${config.cloudinary.apiSecret}`);
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudinary.cloudName)}/resources/${type}/upload?public_ids=${encodeURIComponent(publicId)}`,
    { headers: { Authorization: `Basic ${credentials}` } }
  );
  if (!response.ok) {
    console.error("Cloudinary asset verification failed", JSON.stringify({ status: response.status, type }));
    throwError("Storage could not verify the uploaded file. Please try the upload again.", 502, "STORAGE_VERIFICATION_FAILED");
  }
  const payload = await response.json();
  const asset = payload.resources?.[0];
  if (!asset || asset.public_id !== publicId || asset.resource_type !== type || !asset.secure_url) {
    throwError("Storage did not return the uploaded file.", 400, "INVALID_MEDIA_ASSET");
  }
  return asset;
}

async function getDashboard(envObj) {
  const [
    verifiedRow,
    pendingRow,
    donorCount,
    enquiryCount,
    eventCount,
    programCount,
    galleryCount,
    recentActivity,
    recentDonations,
  ] = await Promise.all([
    db(envObj)
      .select({ amount: sql`coalesce(sum(${donations.amountPaise}), 0)` })
      .from(donations)
      .where(eq(donations.status, "verified")),
    db(envObj)
      .select({ amount: sql`coalesce(sum(${donations.amountPaise}), 0)` })
      .from(donations)
      .where(eq(donations.status, "pending")),
    db(envObj).select({ total: count() }).from(donors),
    db(envObj).select({ total: count() }).from(enquiries),
    db(envObj).select({ total: count() }).from(events).where(eq(events.status, "published")),
    db(envObj).select({ total: count() }).from(programs).where(eq(programs.status, "published")),
    db(envObj).select({ total: count() }).from(galleryItems).where(eq(galleryItems.status, "published")),
    db(envObj)
      .select()
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt))
      .limit(10),
    db(envObj)
      .select()
      .from(donations)
      .orderBy(desc(donations.createdAt))
      .limit(5),
  ]);

  return {
    verifiedDonationPaise: Number(verifiedRow[0].amount),
    pendingDonationPaise: Number(pendingRow[0].amount),
    totalDonors: donorCount[0].total,
    totalEnquiries: enquiryCount[0].total,
    totalEvents: eventCount[0].total,
    totalPrograms: programCount[0].total,
    totalGalleryItems: galleryCount[0].total,
    recentActivity,
    recentDonations,
  };
}

async function nextIdCardNumber(envObj) {
  const year = new Date().getFullYear();
  const [row] = await db(envObj)
    .insert(idCardSequences)
    .values({ cardYear: year, currentValue: 1, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: idCardSequences.cardYear,
      set: {
        currentValue: sql`${idCardSequences.currentValue} + 1`,
        updatedAt: new Date(),
      },
    })
    .returning();
  return `RADS-${year}-${String(row.currentValue).padStart(4, "0")}`;
}

function defaultIdCardDates() {
  const now = new Date();
  const issueDate = now.toISOString().slice(0, 10);
  const nextYear = new Date(now);
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  nextYear.setDate(nextYear.getDate() - 1);
  return { issueDate, validUntil: nextYear.toISOString().slice(0, 10) };
}

async function createRecord(resource, body, admin, envObj) {
  if (resource === "expenses") {
    const value = parse(expenseSchema, body);
    const [record] = await db(envObj).insert(expenses).values({
      ...value,
      paidTo: value.paidTo || null,
      billNumber: value.billNumber || null,
      description: value.description || null,
      receiptUrl: value.receiptUrl || null,
      createdBy: admin.id,
    }).returning();
    await logActivity(envObj, admin.id, "expenses.created", "expenses", record.id, { amountPaise: record.amountPaise });
    return record;
  }
  if (resource === "id-cards") {
    const value = parse(idCardSchema, body);
    const defaults = defaultIdCardDates();
    const cardNumber = await nextIdCardNumber(envObj);
    const [record] = await db(envObj).insert(idCards).values({
      cardNumber,
      fullName: value.fullName,
      phone: value.phone,
      address: value.address,
      memberType: value.memberType || "Volunteer",
      designation: value.designation || "Member",
      experienceYears: value.experienceYears || null,
      workDetails: value.workDetails || null,
      joiningDate: value.joiningDate || null,
      bloodGroup: value.bloodGroup || null,
      mediaId: value.mediaId || null,
      photoUrl: value.photoUrl || null,
      issueDate: value.issueDate || defaults.issueDate,
      validUntil: value.validUntil || defaults.validUntil,
      status: value.status || "draft",
      createdBy: admin.id,
    }).returning();
    await logActivity(envObj, admin.id, "id_cards.created", "id_cards", record.id, { cardNumber });
    return record;
  }
  if (resource === "media") {
    const type = body.type === "video" ? "video" : body.type === "image" ? "image" : null;
    if (!type || typeof body.cloudinaryPublicId !== "string" || !body.cloudinaryPublicId) {
      throwError("A valid media type and Cloudinary public ID are required.", 400);
    }
    // The browser's URL/size fields are deliberately ignored: verify the
    // signed direct upload with Cloudinary before inserting any database row.
    const asset = await verifyCloudinaryAsset(envObj, type, body.cloudinaryPublicId);
    const [record] = await db(envObj).insert(mediaAssets).values({
      ownerId: admin.id,
      type,
      cloudinaryPublicId: asset.public_id,
      secureUrl: asset.secure_url,
      thumbnailUrl: type === "image" ? asset.secure_url : null,
      bytes: asset.bytes || null,
      mimeType: asset.format ? `${type}/${asset.format}` : null,
      durationSeconds: asset.duration ? Math.round(asset.duration) : null,
    }).returning();
    await logActivity(envObj, admin.id, "media.created", "media_assets", record.id);
    return record;
  }
  if (resource === "donations") {
    const value = parse(donationSchema, body);
    const [record] = await db(envObj)
      .insert(donations)
      .values({
        ...value,
        donationAt: new Date(value.donationAt),
        receivedAt: value.receivedAt ? new Date(value.receivedAt) : null,
      })
      .returning();
    await logActivity(envObj, admin.id, "donation.created", "donations", record.id, { status: "pending" });
    return record;
  }

  if (resource === "enquiry-notes") {
    if (!body.enquiryId) throwError("enquiryId is required.", 400);
    const [record] = await db(envObj)
      .insert(enquiryNotes)
      .values({ enquiryId: body.enquiryId, authorId: admin.id, note: body.note })
      .returning();
    return record;
  }

  if (resource === "donation-notes") {
    if (!body.donationId) throwError("donationId is required.", 400);
    const [record] = await db(envObj)
      .insert(donationNotes)
      .values({ donationId: body.donationId, authorId: admin.id, note: body.note })
      .returning();
    return record;
  }

  const table = resources[resource];
  const value = safeFields(resource, body);
  if (!table || !Object.keys(value).length) throwError("Invalid resource data.", 400);

  if (resource === "donors") {
    value.emailNormalized = value.email?.trim().toLowerCase() || null;
    value.mobileNormalized = value.mobile?.replace(/\D/g, "") || null;
  }
  if (resource === "content") {
    value.updatedBy = admin.id;
  }
  if (resource === "events" && Object.hasOwn(value, "eventAt")) {
    value.eventAt = value.eventAt ? new Date(value.eventAt) : null;
  }
  if (resource === "campaigns") {
    if (Object.hasOwn(value, "startDate")) value.startDate = value.startDate ? new Date(value.startDate) : null;
    if (Object.hasOwn(value, "endDate")) value.endDate = value.endDate ? new Date(value.endDate) : null;
    if (Object.hasOwn(value, "raisedPaise")) value.raisedPaise = Math.max(0, Number(value.raisedPaise) || 0);
  }

  const [record] = await db(envObj).insert(table).values(value).returning();
  await logActivity(envObj, admin.id, `${resource}.created`, resource, record.id);
  return record;
}

async function updateRecord(resource, id, body, admin, envObj) {
  if (resource === "expenses") {
    const value = parse(expenseUpdateSchema, body);
    if (!Object.keys(value).length) throwError("No fields to update.", 400);
    const update = { ...value, updatedAt: new Date() };
    for (const k of ["paidTo", "billNumber", "description", "receiptUrl"]) {
      if (Object.hasOwn(update, k) && update[k] === "") update[k] = null;
    }
    const [record] = await db(envObj).update(expenses).set(update).where(eq(expenses.id, id)).returning();
    if (!record) throwError("Expense not found.", 404, "NOT_FOUND");
    await logActivity(envObj, admin.id, "expenses.updated", "expenses", id);
    return record;
  }
  if (resource === "appointments") {
    const value = parse(appointmentUpdateSchema, body);
    if (!Object.keys(value).length) throwError("No fields to update.", 400);
    const update = { ...value, updatedAt: new Date() };
    if (Object.hasOwn(update, "adminNotes") && update.adminNotes === "") update.adminNotes = null;
    const [record] = await db(envObj).update(appointments).set(update).where(eq(appointments.id, id)).returning();
    if (!record) throwError("Appointment or letter not found.", 404, "NOT_FOUND");
    await logActivity(envObj, admin.id, `appointments.${record.status}`, "appointments", id);
    return record;
  }
  if (resource === "id-cards") {
    const value = parse(idCardUpdateSchema, body);
    if (!Object.keys(value).length) throwError("No fields to update.", 400);
    const update = { ...value, updatedAt: new Date() };
    if (Object.hasOwn(update, "photoUrl") && update.photoUrl === "") update.photoUrl = null;
    if (Object.hasOwn(update, "bloodGroup") && update.bloodGroup === "") update.bloodGroup = null;
    if (Object.hasOwn(update, "experienceYears") && update.experienceYears === "") update.experienceYears = null;
    if (Object.hasOwn(update, "workDetails") && update.workDetails === "") update.workDetails = null;
    if (Object.hasOwn(update, "joiningDate") && update.joiningDate === "") update.joiningDate = null;
    const [record] = await db(envObj).update(idCards).set(update).where(eq(idCards.id, id)).returning();
    if (!record) throwError("ID card not found.", 404, "NOT_FOUND");
    await logActivity(envObj, admin.id, `id_cards.${record.status === "published" ? "published" : "updated"}`, "id_cards", id);
    return record;
  }
  if (resource === "donations") {
    const value = safeFields("donations", body);
    const status = body.status;
    const validStatuses = ["pending", "verified", "failed", "refunded", "cancelled"];
    if (status && !validStatuses.includes(status)) throwError("Invalid donation status.", 400);
    if (status === "verified" && !body.receivedAt) throwError("A payment received date is required for manual verification.", 400);
    const update = { ...value, ...(status ? { status } : {}), updatedAt: new Date() };
    if (status === "verified") {
      Object.assign(update, { receivedAt: new Date(body.receivedAt), verifiedAt: new Date(), verifiedBy: admin.id });
    }
    const [record] = await db(envObj).update(donations).set(update).where(eq(donations.id, id)).returning();
    if (!record) throwError("Donation not found.", 404, "NOT_FOUND");
    await logActivity(envObj, admin.id, `donation.status_${record.status}`, "donations", id);
    return record;
  }

  const table = resources[resource];
  const value = safeFields(resource, body);
  if (!table || !Object.keys(value).length) throwError("Invalid resource data.", 400);

  if (resource === "donors") {
    if (value.email) value.emailNormalized = value.email.trim().toLowerCase();
    if (value.mobile) value.mobileNormalized = value.mobile.replace(/\D/g, "");
  }
  if (resource === "content") value.updatedBy = admin.id;
  if (resource === "events" && Object.hasOwn(value, "eventAt")) {
    value.eventAt = value.eventAt ? new Date(value.eventAt) : null;
  }
  if (resource === "campaigns") {
    if (Object.hasOwn(value, "startDate")) value.startDate = value.startDate ? new Date(value.startDate) : null;
    if (Object.hasOwn(value, "endDate")) value.endDate = value.endDate ? new Date(value.endDate) : null;
    if (Object.hasOwn(value, "raisedPaise")) value.raisedPaise = Math.max(0, Number(value.raisedPaise) || 0);
  }

  const [record] = await db(envObj)
    .update(table)
    .set({ ...value, updatedAt: new Date() })
    .where(eq(table.id, id))
    .returning();

  if (!record) throwError("Record not found.", 404, "NOT_FOUND");
  await logActivity(envObj, admin.id, `${resource}.updated`, resource, id);
  return record;
}

async function deleteRecord(resource, id, admin, envObj) {
  const table = resources[resource];
  if (!table || resource === "activity-logs") throwError("This resource cannot be deleted.", 400);
  const [record] = await db(envObj).delete(table).where(eq(table.id, id)).returning();
  if (!record) throwError("Record not found.", 404, "NOT_FOUND");

  if (resource === "gallery" && record.mediaId && envObj?.LOCAL_MEDIA) {
    try {
      const [media] = await db(envObj).select().from(mediaAssets).where(eq(mediaAssets.id, record.mediaId)).limit(1);
      if (media?.cloudinaryPublicId?.startsWith("local/")) {
        const key = media.cloudinaryPublicId.replace(/^local\//, "");
        await envObj.LOCAL_MEDIA.delete?.(key);
        await db(envObj).delete(mediaAssets).where(eq(mediaAssets.id, media.id));
      }
    } catch {
      // Best-effort blob cleanup after deleting gallery item
    }
  }

  await logActivity(envObj, admin.id, `${resource}.deleted`, resource, id);
}

async function getRecord(resource, id, envObj) {
  const table = resources[resource];
  if (!table) throwError("Unknown resource.", 400);

  if (resource === "donations") {
    const [row] = await db(envObj)
      .select({ donation: donations, donor: donors })
      .from(donations)
      .leftJoin(donors, eq(donations.donorId, donors.id))
      .where(eq(donations.id, id))
      .limit(1);
    if (!row) throwError("Record not found.", 404, "NOT_FOUND");
    return { ...row.donation, donor: row.donor };
  }

  const [record] = await db(envObj).select().from(table).where(eq(table.id, id)).limit(1);
  if (!record) throwError("Record not found.", 404, "NOT_FOUND");

  if (resource === "donors") {
    const donorDonations = await db(envObj)
      .select()
      .from(donations)
      .where(eq(donations.donorId, id))
      .orderBy(desc(donations.createdAt))
      .limit(50);
    return { ...record, donations: donorDonations };
  }

  return record;
}

export const handleAdmin = withErrors(async (request, env, pathname) => {
  const { admin } = await requireAdmin(request, env, {
    csrf: !["GET", "HEAD"].includes(request.method),
  });

  const url = new URL(request.url);
  const query = getQuery(url);
  const segments = getPathSegments(pathname, "/api/admin/");
  const [resource, id] = segments;

  // Upload capability discovery for Admin UI
  if (resource === "upload-config" && request.method === "GET") {
    const limits = getUploadLimits(env);
    const mode = hasCloudinary(env)
      ? "cloudinary"
      : env.LOCAL_MEDIA
        ? "local"
        : "unconfigured";
    return json(200, { mode, ...limits });
  }

  // Built-in media upload (Wrangler local R2 bucket in dev, or Neon DB blob store on Render)
  if (resource === "local-upload" && request.method === "POST") {
    if (!env.LOCAL_MEDIA) {
      throwError("Media storage is not configured on this server.", 503, "MEDIA_CONFIGURATION_REQUIRED");
    }
    const formData = await request.formData();
    const file = formData.get("file");
    const fileMeta = await saveUploadedFileToR2(env, file, getUploadLimits(env));

    if (isLocalFallbackMode(env)) {
      const record = await createLocalMediaRecord(env, admin.id, fileMeta);
      return json(201, record);
    }

    const [record] = await db(env).insert(mediaAssets).values({
      ownerId: admin.id,
      type: fileMeta.type,
      cloudinaryPublicId: `local/${fileMeta.key}`,
      secureUrl: fileMeta.secureUrl,
      thumbnailUrl: fileMeta.thumbnailUrl,
      bytes: fileMeta.bytes,
      mimeType: fileMeta.mimeType,
    }).returning();
    await logActivity(env, admin.id, "media.created", "media_assets", record.id);
    return json(201, record);
  }

  if (isLocalFallbackMode(env)) {
    if (resource === "dashboard" && request.method === "GET") {
      const [stats, totalEvents, paymentStats] = await Promise.all([
        getLocalDashboardStats(env),
        countPublishedLocalEvents(env),
        getLocalPaymentsDashboardStats(env),
      ]);
      return json(200, { ...stats, ...paymentStats, totalEvents });
    }
    if (resource === "donors" && request.method === "GET" && !id) {
      const { page, pageSize } = parsePagination(query);
      return json(200, await listLocalDonors(env, { page, pageSize, search: query.search || "" }));
    }
    if (resource === "donations" && request.method === "GET" && !id) {
      const { page, pageSize } = parsePagination(query);
      return json(200, await listLocalDonations(env, { page, pageSize }));
    }
    if (resource === "gallery-categories" && request.method === "GET") {
      return json(200, { items: LOCAL_GALLERY_CATEGORIES, page: 1, pageSize: LOCAL_GALLERY_CATEGORIES.length, total: LOCAL_GALLERY_CATEGORIES.length });
    }
    if (resource === "gallery") {
      if (request.method === "GET") {
        if (id) return json(200, await getLocalGalleryItem(env, id));
        const { page, pageSize } = parsePagination(query);
        const { rows, total } = await listLocalGallery(env, { page, pageSize, publishedOnly: false });
        return json(200, { items: rows.map(({ item, media, category }) => ({ ...item, media, category })), page, pageSize, total });
      }
      if (request.method === "POST") {
        const body = await bodyJson(request);
        return json(201, await createLocalGalleryItem(env, body));
      }
      if (request.method === "PATCH" && id) {
        const body = await bodyJson(request);
        return json(200, await updateLocalGalleryItem(env, id, body));
      }
      if (request.method === "DELETE" && id) {
        await deleteLocalGalleryItem(env, id);
        return new Response(null, { status: 204 });
      }
      return methodNotAllowed(["GET", "POST", "PATCH", "DELETE"]);
    }
    if (resource === "events") {
      if (request.method === "GET") {
        if (id) return json(200, await getLocalEventById(env, id));
        const { page, pageSize } = parsePagination(query);
        const { rows, total } = await listLocalEvents(env, { page, pageSize, publishedOnly: false, search: query.search || "" });
        return json(200, { items: rows.map(({ event, media }) => ({ ...event, media })), page, pageSize, total });
      }
      if (request.method === "POST") {
        const body = await bodyJson(request);
        return json(201, await createLocalEvent(env, body));
      }
      if (request.method === "PATCH" && id) {
        const body = await bodyJson(request);
        return json(200, await updateLocalEvent(env, id, body));
      }
      if (request.method === "DELETE" && id) {
        await deleteLocalEvent(env, id);
        return new Response(null, { status: 204 });
      }
      return methodNotAllowed(["GET", "POST", "PATCH", "DELETE"]);
    }
    if (resource === "id-cards") {
      if (request.method === "GET") {
        if (id) return json(200, await getLocalIdCard(env, id, { publishedOnly: false }));
        const { page, pageSize } = parsePagination(query);
        return json(200, await listLocalIdCards(env, { page, pageSize, publishedOnly: false, search: query.search || "" }));
      }
      if (request.method === "POST") {
        const body = await bodyJson(request);
        const value = parse(idCardSchema, body);
        return json(201, await createLocalIdCard(env, admin.id, value));
      }
      if (request.method === "PATCH" && id) {
        const body = await bodyJson(request);
        const value = parse(idCardUpdateSchema, body);
        return json(200, await updateLocalIdCard(env, id, value));
      }
      if (request.method === "DELETE" && id) {
        await deleteLocalIdCard(env, id);
        return new Response(null, { status: 204 });
      }
      return methodNotAllowed(["GET", "POST", "PATCH", "DELETE"]);
    }
    if (request.method === "GET" && ["campaigns", "enquiries", "activity-logs", "content", "programs"].includes(resource) && !id) {
      return json(200, { items: [], page: 1, pageSize: 25, total: 0 });
    }
    throwError("This admin section requires Neon DATABASE_URL to be configured in backend/.dev.vars.", 503, "CONFIGURATION_REQUIRED");
  }

  // Dashboard
  if (resource === "dashboard" && request.method === "GET") {
    return json(200, await getDashboard(env));
  }

  // Upload signature (Cloudinary)
  if (resource === "upload-signature" && request.method === "POST") {
    const body = await bodyJson(request);
    const type = body.type === "video" ? "video" : "image";
    const config = getCloudinaryEnv(env);
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `rads/${type}s`;
    const signature = await sha1hex(`folder=${folder}&timestamp=${timestamp}${config.cloudinary.apiSecret}`);
    return json(200, {
      timestamp, folder, signature,
      apiKey: config.cloudinary.apiKey,
      cloudName: config.cloudinary.cloudName,
      resourceType: type,
      maxBytes: type === "video" ? config.maxVideoBytes : config.maxImageBytes,
    });
  }

  if (!resource) return methodNotAllowed(["GET", "POST", "PATCH", "DELETE"]);

  // GET list or single record
  if (request.method === "GET") {
    if (id) {
      return json(200, await getRecord(resource, id, env));
    }
    return json(200, await listResource(resource, query, env));
  }

  // POST create
  if (request.method === "POST") {
    const body = await bodyJson(request);
    return json(201, await createRecord(resource, body, admin, env));
  }

  // PATCH update
  if (request.method === "PATCH" && id) {
    const body = await bodyJson(request);
    return json(200, await updateRecord(resource, id, body, admin, env));
  }

  // DELETE
  if (request.method === "DELETE" && id) {
    await deleteRecord(resource, id, admin, env);
    return new Response(null, { status: 204 });
  }

  return methodNotAllowed(["GET", "POST", "PATCH", "DELETE"]);
});

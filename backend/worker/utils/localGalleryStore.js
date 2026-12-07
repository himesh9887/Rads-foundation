/**
 * Local Wrangler R2-backed media and gallery metadata store.
 * Used only in local development when Neon DATABASE_URL or Cloudinary
 * credentials are not configured. Never activated in production.
 */

import { throwError } from "./response.js";

const MEDIA_DB_KEY = "_db/media.json";
const GALLERY_DB_KEY = "_db/gallery.json";

const ALLOWED_IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const ALLOWED_VIDEO_TYPES = {
  "video/mp4": "mp4",
  "video/webm": "webm",
};

export const LOCAL_GALLERY_CATEGORIES = [
  { id: "11111111-1111-4111-8111-111111111101", name: "Education", slug: "education" },
  { id: "11111111-1111-4111-8111-111111111102", name: "Healthcare", slug: "healthcare" },
  { id: "11111111-1111-4111-8111-111111111103", name: "Women Empowerment", slug: "women-empowerment" },
  { id: "11111111-1111-4111-8111-111111111104", name: "Food Relief", slug: "food-relief" },
  { id: "11111111-1111-4111-8111-111111111105", name: "Rural Development", slug: "rural-development" },
  { id: "11111111-1111-4111-8111-111111111106", name: "Events", slug: "events" },
  { id: "11111111-1111-4111-8111-111111111107", name: "Community Activities", slug: "community-activities" },
  { id: "11111111-1111-4111-8111-111111111108", name: "Other", slug: "other" },
];

const categoryById = new Map(LOCAL_GALLERY_CATEGORIES.map((c) => [c.id, c]));
const categoryBySlug = new Map(LOCAL_GALLERY_CATEGORIES.map((c) => [c.slug, c]));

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

function normalizePlacements(value) {
  if (!Array.isArray(value)) return ["gallery"];
  return value.filter((item) => typeof item === "string" && item.trim());
}

export async function saveUploadedFileToR2(env, file, limits) {
  if (!env?.LOCAL_MEDIA) {
    throwError("Local media bucket is not configured.", 503, "MEDIA_CONFIGURATION_REQUIRED");
  }
  if (!file || typeof file.arrayBuffer !== "function") {
    throwError("Please select a photo or video file to upload.", 400, "INVALID_MEDIA_ASSET");
  }

  const mimeType = String(file.type || "").toLowerCase();
  const isImage = Object.hasOwn(ALLOWED_IMAGE_TYPES, mimeType);
  const isVideo = Object.hasOwn(ALLOWED_VIDEO_TYPES, mimeType);
  if (!isImage && !isVideo) {
    throwError("Unsupported file format. Use JPG, PNG, WebP, MP4, or WebM.", 400, "INVALID_MEDIA_TYPE");
  }

  const maxBytes = isImage ? limits.maxImageBytes : limits.maxVideoBytes;
  if (file.size > maxBytes) {
    const maxMb = Math.max(1, Math.round(maxBytes / (1024 * 1024)));
    throwError(
      isImage ? `Images must be ${maxMb} MB or smaller.` : `Videos must be ${maxMb} MB or smaller.`,
      400,
      "FILE_TOO_LARGE"
    );
  }

  const ext = isImage ? ALLOWED_IMAGE_TYPES[mimeType] : ALLOWED_VIDEO_TYPES[mimeType];
  const key = `media/${crypto.randomUUID()}.${ext}`;
  const buffer = await file.arrayBuffer();

  await env.LOCAL_MEDIA.put(key, buffer, {
    httpMetadata: { contentType: mimeType },
  });

  const type = isImage ? "image" : "video";
  const secureUrl = `/api/public/local-media/${key}`;

  return {
    key,
    type,
    secureUrl,
    thumbnailUrl: isImage ? secureUrl : null,
    bytes: buffer.byteLength,
    mimeType,
  };
}

export async function serveLocalMediaResponse(request, env, rawKey) {
  if (!env?.LOCAL_MEDIA) {
    throwError("Local media bucket is not available.", 404, "NOT_FOUND");
  }
  const key = decodeURIComponent(rawKey || "").replace(/^\/+/, "");
  if (!key.startsWith("media/") || key.includes("..")) {
    throwError("Media file not found.", 404, "NOT_FOUND");
  }

  const rangeHeader = request.headers.get("Range");
  if (rangeHeader) {
    const head = await env.LOCAL_MEDIA.head(key);
    if (!head) throwError("Media file not found.", 404, "NOT_FOUND");

    const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), head.size - 1) : head.size - 1;
      if (start < head.size && start <= end) {
        const length = end - start + 1;
        const partial = await env.LOCAL_MEDIA.get(key, { range: { offset: start, length } });
        if (!partial) throwError("Media file not found.", 404, "NOT_FOUND");

        const headers = new Headers();
        partial.writeHttpMetadata(headers);
        headers.set("Accept-Ranges", "bytes");
        headers.set("Content-Range", `bytes ${start}-${end}/${head.size}`);
        headers.set("Content-Length", String(length));
        headers.set("Cache-Control", "public, max-age=31536000, immutable");
        return new Response(partial.body, { status: 206, headers });
      }
    }
  }

  const object = await env.LOCAL_MEDIA.get(key);
  if (!object) throwError("Media file not found.", 404, "NOT_FOUND");

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Length", String(object.size));
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  return new Response(object.body, { status: 200, headers });
}

export async function createLocalMediaRecord(env, ownerId, fileMeta) {
  const mediaList = await readJsonList(env.LOCAL_MEDIA, MEDIA_DB_KEY);
  const now = new Date().toISOString();
  const record = {
    id: crypto.randomUUID(),
    ownerId,
    type: fileMeta.type,
    cloudinaryPublicId: `local/${fileMeta.key}`,
    r2Key: fileMeta.key,
    secureUrl: fileMeta.secureUrl,
    thumbnailUrl: fileMeta.thumbnailUrl,
    bytes: fileMeta.bytes,
    mimeType: fileMeta.mimeType,
    durationSeconds: null,
    createdAt: now,
  };
  mediaList.unshift(record);
  await writeJsonList(env.LOCAL_MEDIA, MEDIA_DB_KEY, mediaList);
  return record;
}

export async function listLocalGallery(
  env,
  { page = 1, pageSize = 20, publishedOnly = false, categorySlug = "", typeFilter = "", placementFilter = "" } = {}
) {
  const [galleryList, mediaList] = await Promise.all([
    readJsonList(env.LOCAL_MEDIA, GALLERY_DB_KEY),
    readJsonList(env.LOCAL_MEDIA, MEDIA_DB_KEY),
  ]);

  const mediaById = new Map(mediaList.map((m) => [m.id, m]));
  const filterCat = categorySlug ? categoryBySlug.get(categorySlug) : null;

  let joined = galleryList.map((item) => ({
    item,
    media: mediaById.get(item.mediaId) || null,
    category: item.categoryId ? categoryById.get(item.categoryId) || null : null,
  }));

  if (publishedOnly) {
    joined = joined.filter(({ item }) => item.status === "published");
  }
  if (filterCat) {
    joined = joined.filter(({ item }) => item.categoryId === filterCat.id);
  }
  if (typeFilter) {
    joined = joined.filter(({ media }) => media?.type === typeFilter);
  }
  if (placementFilter) {
    joined = joined.filter(({ item }) => Array.isArray(item.placements) && item.placements.includes(placementFilter));
  }

  if (publishedOnly) {
    joined.sort((a, b) => {
      const orderDiff = (Number(a.item.displayOrder) || 0) - (Number(b.item.displayOrder) || 0);
      if (orderDiff !== 0) return orderDiff;
      return new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime();
    });
  } else {
    joined.sort((a, b) => new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime());
  }

  const total = joined.length;
  const start = (page - 1) * pageSize;
  const sliced = joined.slice(start, start + pageSize);

  return {
    rows: sliced,
    categories: [...LOCAL_GALLERY_CATEGORIES].sort((a, b) => a.name.localeCompare(b.name)),
    total,
    page,
    pageSize,
  };
}

export async function getLocalGalleryItem(env, id) {
  const galleryList = await readJsonList(env.LOCAL_MEDIA, GALLERY_DB_KEY);
  const found = galleryList.find((item) => item.id === id);
  if (!found) throwError("Record not found.", 404, "NOT_FOUND");
  return found;
}

export async function createLocalGalleryItem(env, body) {
  const title = String(body.title || "").trim();
  if (!title) throwError("Title is required.", 400);
  if (!body.mediaId) throwError("mediaId is required.", 400);

  const mediaList = await readJsonList(env.LOCAL_MEDIA, MEDIA_DB_KEY);
  if (!mediaList.some((m) => m.id === body.mediaId)) {
    throwError("Referenced media file was not found.", 400, "INVALID_MEDIA_ASSET");
  }

  const galleryList = await readJsonList(env.LOCAL_MEDIA, GALLERY_DB_KEY);
  const now = new Date().toISOString();
  const status = ["draft", "published", "archived"].includes(body.status) ? body.status : "published";

  const record = {
    id: crypto.randomUUID(),
    mediaId: body.mediaId,
    categoryId: body.categoryId && categoryById.has(body.categoryId) ? body.categoryId : null,
    title,
    shortDescription: typeof body.shortDescription === "string" ? body.shortDescription.trim() : "",
    fullDescription: typeof body.fullDescription === "string" ? body.fullDescription.trim() : "",
    altText: String(body.altText || title).trim(),
    activityDate: body.activityDate || null,
    location: typeof body.location === "string" ? body.location.trim() : "",
    tags: Array.isArray(body.tags) ? body.tags : [],
    placements: normalizePlacements(body.placements),
    featured: Boolean(body.featured),
    status,
    displayOrder: Number(body.displayOrder) || 0,
    createdAt: now,
    updatedAt: now,
  };

  galleryList.unshift(record);
  await writeJsonList(env.LOCAL_MEDIA, GALLERY_DB_KEY, galleryList);
  return record;
}

export async function updateLocalGalleryItem(env, id, body) {
  const galleryList = await readJsonList(env.LOCAL_MEDIA, GALLERY_DB_KEY);
  const index = galleryList.findIndex((item) => item.id === id);
  if (index === -1) throwError("Record not found.", 404, "NOT_FOUND");

  const current = galleryList[index];
  const next = { ...current };

  if (Object.hasOwn(body, "title")) {
    const title = String(body.title || "").trim();
    if (!title) throwError("Title is required.", 400);
    next.title = title;
  }
  if (Object.hasOwn(body, "shortDescription")) {
    next.shortDescription = typeof body.shortDescription === "string" ? body.shortDescription.trim() : "";
  }
  if (Object.hasOwn(body, "fullDescription")) {
    next.fullDescription = typeof body.fullDescription === "string" ? body.fullDescription.trim() : "";
  }
  if (Object.hasOwn(body, "altText")) {
    next.altText = String(body.altText || next.title).trim();
  }
  if (Object.hasOwn(body, "location")) {
    next.location = typeof body.location === "string" ? body.location.trim() : "";
  }
  if (Object.hasOwn(body, "categoryId")) {
    next.categoryId = body.categoryId && categoryById.has(body.categoryId) ? body.categoryId : null;
  }
  if (Object.hasOwn(body, "placements")) {
    next.placements = normalizePlacements(body.placements);
  }
  if (Object.hasOwn(body, "status") && ["draft", "published", "archived"].includes(body.status)) {
    next.status = body.status;
  }
  if (Object.hasOwn(body, "displayOrder")) {
    next.displayOrder = Number(body.displayOrder) || 0;
  }
  if (Object.hasOwn(body, "featured")) {
    next.featured = Boolean(body.featured);
  }

  next.updatedAt = new Date().toISOString();
  galleryList[index] = next;
  await writeJsonList(env.LOCAL_MEDIA, GALLERY_DB_KEY, galleryList);
  return next;
}

export async function deleteLocalGalleryItem(env, id) {
  const galleryList = await readJsonList(env.LOCAL_MEDIA, GALLERY_DB_KEY);
  const target = galleryList.find((item) => item.id === id);
  if (!target) throwError("Record not found.", 404, "NOT_FOUND");

  const remaining = galleryList.filter((item) => item.id !== id);
  await writeJsonList(env.LOCAL_MEDIA, GALLERY_DB_KEY, remaining);

  const stillReferenced = remaining.some((item) => item.mediaId === target.mediaId);
  if (!stillReferenced && target.mediaId) {
    const mediaList = await readJsonList(env.LOCAL_MEDIA, MEDIA_DB_KEY);
    const mediaItem = mediaList.find((m) => m.id === target.mediaId);
    if (mediaItem) {
      if (mediaItem.r2Key) {
        await env.LOCAL_MEDIA.delete(mediaItem.r2Key).catch(() => {});
      }
      await writeJsonList(
        env.LOCAL_MEDIA,
        MEDIA_DB_KEY,
        mediaList.filter((m) => m.id !== target.mediaId)
      );
    }
  }
}

export async function getLocalDashboardStats(env) {
  const galleryList = await readJsonList(env.LOCAL_MEDIA, GALLERY_DB_KEY);
  const publishedGalleryCount = galleryList.filter((item) => item.status === "published").length;
  return {
    verifiedDonationPaise: 0,
    pendingDonationPaise: 0,
    totalDonors: 0,
    totalEnquiries: 0,
    totalEvents: 0,
    totalPrograms: 0,
    totalGalleryItems: publishedGalleryCount,
    recentActivity: [],
    recentDonations: [],
  };
}

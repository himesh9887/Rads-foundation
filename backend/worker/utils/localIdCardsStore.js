/**
 * Local Wrangler R2-backed ID cards store for local development mode
 * when Neon DATABASE_URL is not configured. Never activated in production.
 */

import { throwError } from "./response.js";

const ID_CARDS_DB_KEY = "_db/id-cards.json";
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

function defaultDates() {
  const now = new Date();
  const issueDate = now.toISOString().slice(0, 10);
  const nextYear = new Date(now);
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  nextYear.setDate(nextYear.getDate() - 1);
  return { issueDate, validUntil: nextYear.toISOString().slice(0, 10) };
}

function generateLocalCardNumber(existing) {
  const year = new Date().getFullYear();
  const prefix = `RADS-${year}-`;
  let maxSeq = 0;
  for (const card of existing) {
    if (typeof card.cardNumber === "string" && card.cardNumber.startsWith(prefix)) {
      const n = Number.parseInt(card.cardNumber.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export async function listLocalIdCards(
  env,
  { page = 1, pageSize = 24, publishedOnly = false, search = "" } = {}
) {
  const [cardsList, mediaList] = await Promise.all([
    readJsonList(env.LOCAL_MEDIA, ID_CARDS_DB_KEY),
    readJsonList(env.LOCAL_MEDIA, MEDIA_DB_KEY),
  ]);

  const mediaById = new Map(mediaList.map((m) => [m.id, m]));
  const needle = String(search || "").trim().toLowerCase();

  let filtered = cardsList;
  if (publishedOnly) {
    filtered = filtered.filter((c) => c.status === "published");
  }
  if (needle) {
    filtered = filtered.filter(
      (c) =>
        String(c.fullName || "").toLowerCase().includes(needle) ||
        String(c.cardNumber || "").toLowerCase().includes(needle) ||
        String(c.phone || "").toLowerCase().includes(needle)
    );
  }

  filtered = [...filtered].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize).map((card) => {
    const media = card.mediaId ? mediaById.get(card.mediaId) || null : null;
    return { ...card, media, photoUrl: card.photoUrl || media?.secureUrl || null };
  });

  return { items, total, page, pageSize };
}

export async function getLocalIdCard(env, idOrNumber, { publishedOnly = false } = {}) {
  const [cardsList, mediaList] = await Promise.all([
    readJsonList(env.LOCAL_MEDIA, ID_CARDS_DB_KEY),
    readJsonList(env.LOCAL_MEDIA, MEDIA_DB_KEY),
  ]);
  const needle = String(idOrNumber || "").trim().toLowerCase();
  const found = cardsList.find(
    (c) =>
      (c.id === idOrNumber || String(c.cardNumber || "").toLowerCase() === needle) &&
      (!publishedOnly || c.status === "published")
  );
  if (!found) throwError("ID card not found.", 404, "NOT_FOUND");
  const media = found.mediaId ? mediaList.find((m) => m.id === found.mediaId) || null : null;
  return { ...found, media, photoUrl: found.photoUrl || media?.secureUrl || null };
}

export async function createLocalIdCard(env, adminId, body) {
  const cardsList = await readJsonList(env.LOCAL_MEDIA, ID_CARDS_DB_KEY);
  const now = new Date().toISOString();
  const defaults = defaultDates();
  const status = ["draft", "published", "archived"].includes(body.status) ? body.status : "draft";

  const record = {
    id: crypto.randomUUID(),
    cardNumber: body.cardNumber || generateLocalCardNumber(cardsList),
    fullName: String(body.fullName || "").trim(),
    phone: String(body.phone || "").trim(),
    address: String(body.address || "").trim(),
    memberType: String(body.memberType || "Volunteer").trim() || "Volunteer",
    designation: String(body.designation || "Member").trim() || "Member",
    experienceYears: body.experienceYears ? String(body.experienceYears).trim() : null,
    workDetails: body.workDetails ? String(body.workDetails).trim() : null,
    joiningDate: body.joiningDate ? String(body.joiningDate).trim() : null,
    bloodGroup: body.bloodGroup ? String(body.bloodGroup).trim() : null,
    mediaId: body.mediaId || null,
    photoUrl: body.photoUrl ? String(body.photoUrl).trim() : null,
    issueDate: body.issueDate || defaults.issueDate,
    validUntil: body.validUntil || defaults.validUntil,
    status,
    createdBy: adminId || null,
    createdAt: now,
    updatedAt: now,
  };

  cardsList.unshift(record);
  await writeJsonList(env.LOCAL_MEDIA, ID_CARDS_DB_KEY, cardsList);
  return record;
}

export async function updateLocalIdCard(env, id, body) {
  const cardsList = await readJsonList(env.LOCAL_MEDIA, ID_CARDS_DB_KEY);
  const index = cardsList.findIndex((c) => c.id === id);
  if (index === -1) throwError("ID card not found.", 404, "NOT_FOUND");

  const next = { ...cardsList[index] };
  for (const key of ["fullName", "phone", "address", "memberType", "designation", "experienceYears", "workDetails", "joiningDate", "bloodGroup", "photoUrl", "issueDate", "validUntil"]) {
    if (Object.hasOwn(body, key)) {
      next[key] = body[key] === null ? null : String(body[key]).trim();
    }
  }
  if (Object.hasOwn(body, "mediaId")) next.mediaId = body.mediaId || null;
  if (Object.hasOwn(body, "status") && ["draft", "published", "archived"].includes(body.status)) {
    next.status = body.status;
  }
  next.updatedAt = new Date().toISOString();
  cardsList[index] = next;
  await writeJsonList(env.LOCAL_MEDIA, ID_CARDS_DB_KEY, cardsList);
  return next;
}

export async function deleteLocalIdCard(env, id) {
  const cardsList = await readJsonList(env.LOCAL_MEDIA, ID_CARDS_DB_KEY);
  const target = cardsList.find((c) => c.id === id);
  if (!target) throwError("ID card not found.", 404, "NOT_FOUND");
  await writeJsonList(
    env.LOCAL_MEDIA,
    ID_CARDS_DB_KEY,
    cardsList.filter((c) => c.id !== id)
  );
}

import { count, desc, eq, ilike, sql } from "drizzle-orm";
import { activityLogs, campaigns, donors, donations, enquiries, events, galleryItems, mediaAssets, paymentConfigurations, programs, websiteContent } from "./db/schema.js";
import { db } from "./db/client.js";
import { badRequest } from "./http.js";
import { donationSchema, parse, upiSchema } from "./validation.js";
import { logActivity } from "./activity.js";

const resources = { campaigns, donors, donations, events, programs, enquiries, gallery: galleryItems, content: websiteContent, "payment-configurations": paymentConfigurations, "activity-logs": activityLogs, media: mediaAssets };
const writable = {
  campaigns: ["title", "slug", "description", "targetPaise", "category", "coverMediaId", "startDate", "endDate", "status", "displayOrder"],
  donors: ["fullName", "email", "mobile", "address", "city", "state", "pinCode", "consentAt"],
  events: ["title", "slug", "description", "eventAt", "location", "category", "mediaId", "status"],
  programs: ["title", "slug", "shortDescription", "description", "category", "mediaId", "status", "displayOrder"],
  enquiries: ["status"], gallery: ["mediaId", "categoryId", "title", "shortDescription", "fullDescription", "altText", "activityDate", "location", "tags", "featured", "status", "displayOrder"], content: ["section", "contentKey", "value", "status"], media: ["type", "cloudinaryPublicId", "secureUrl", "thumbnailUrl", "bytes", "mimeType", "durationSeconds"],
  donations: ["donorId", "campaignId", "paymentMethod", "paymentReference", "upiTransactionReference", "adminNotes"],
};
const safeFields = (resource, body) => Object.fromEntries((writable[resource] || []).filter((key) => Object.hasOwn(body, key)).map((key) => [key, body[key]]));
export async function list(resource, query) {
  const table = resources[resource]; if (!table) throw badRequest("Unknown resource.");
  const page = Math.max(1, Number(query.page || 1)); const pageSize = Math.min(100, Math.max(1, Number(query.pageSize || 25))); const search = String(query.search || "").trim();
  const titleColumn = table.title || table.fullName || table.name || table.action;
  const where = search && titleColumn ? ilike(titleColumn, `%${search.replace(/[%_]/g, "")}%`) : undefined;
  const [items, totalRow] = await Promise.all([db().select().from(table).where(where).orderBy(desc(table.createdAt)).limit(pageSize).offset((page - 1) * pageSize), db().select({ total: count() }).from(table).where(where)]);
  return { items, page, pageSize, total: totalRow[0].total };
}
export async function create(resource, body, admin) {
  if (resource === "donations") return createDonation(body, admin);
  if (resource === "payment-configurations") return savePaymentConfig(body, admin);
  const table = resources[resource]; const value = safeFields(resource, body); if (!table || !Object.keys(value).length) throw badRequest("Invalid resource data.");
  if (resource === "donors") { value.emailNormalized = value.email?.trim().toLowerCase() || null; value.mobileNormalized = value.mobile?.replace(/\D/g, "") || null; }
  const [record] = await db().insert(table).values({ ...value, ...(resource === "content" ? { updatedBy: admin.id } : {}) }).returning(); await logActivity(admin.id, `${resource}.created`, resource, record.id); return record;
}
export async function update(resource, id, body, admin) {
  if (resource === "donations") return updateDonation(id, body, admin);
  if (resource === "payment-configurations") return savePaymentConfig(body, admin, id);
  const table = resources[resource]; const value = safeFields(resource, body); if (!table || !Object.keys(value).length) throw badRequest("Invalid resource data.");
  if (resource === "donors") { if (value.email) value.emailNormalized = value.email.trim().toLowerCase(); if (value.mobile) value.mobileNormalized = value.mobile.replace(/\D/g, ""); }
  const [record] = await db().update(table).set({ ...value, updatedAt: new Date(), ...(resource === "content" ? { updatedBy: admin.id } : {}) }).where(eq(table.id, id)).returning(); if (!record) throw badRequest("Record not found."); await logActivity(admin.id, `${resource}.updated`, resource, id); return record;
}
export async function remove(resource, id, admin) { const table = resources[resource]; if (!table || resource === "activity-logs") throw badRequest("This resource cannot be deleted."); const [record] = await db().delete(table).where(eq(table.id, id)).returning(); if (!record) throw badRequest("Record not found."); await logActivity(admin.id, `${resource}.deleted`, resource, id); }
export async function dashboard() { const [verified, pending, donorCount, enquiryCount, campaignCount] = await Promise.all([db().select({ amount: sql`coalesce(sum(${donations.amountPaise}), 0)` }).from(donations).where(eq(donations.status, "verified")), db().select({ amount: sql`coalesce(sum(${donations.amountPaise}), 0)` }).from(donations).where(eq(donations.status, "pending")), db().select({ total: count() }).from(donors), db().select({ total: count() }).from(enquiries), db().select({ total: count() }).from(campaigns)]); return { verifiedDonationPaise: Number(verified[0].amount), pendingDonationPaise: Number(pending[0].amount), totalDonors: donorCount[0].total, totalEnquiries: enquiryCount[0].total, totalCampaigns: campaignCount[0].total }; }
async function createDonation(body, admin) { const value = parse(donationSchema, body); const [record] = await db().insert(donations).values({ ...value, donationAt: new Date(value.donationAt), receivedAt: value.receivedAt ? new Date(value.receivedAt) : null }).returning(); await logActivity(admin.id, "donation.created", "donations", record.id, { status: "pending" }); return record; }
async function updateDonation(id, body, admin) { const value = safeFields("donations", body); const status = body.status; if (status && !["pending", "verified", "failed", "refunded", "cancelled"].includes(status)) throw badRequest("Invalid donation status."); if (status === "verified" && !body.receivedAt) throw badRequest("A payment received date is required for manual verification."); const update = { ...value, ...(status ? { status } : {}), updatedAt: new Date() }; if (status === "verified") Object.assign(update, { receivedAt: new Date(body.receivedAt), verifiedAt: new Date(), verifiedBy: admin.id }); const [record] = await db().update(donations).set(update).where(eq(donations.id, id)).returning(); if (!record) throw badRequest("Donation not found."); await logActivity(admin.id, `donation.status_${record.status}`, "donations", id, { manuallyVerified: status === "verified" }); return record; }
async function savePaymentConfig(body, admin, id) { const value = parse(upiSchema, body); const payload = { ...value, effectiveAt: new Date(value.effectiveAt), updatedBy: admin.id, ...(id ? {} : { createdBy: admin.id }) }; const [record] = id ? await db().update(paymentConfigurations).set({ ...payload, updatedAt: new Date() }).where(eq(paymentConfigurations.id, id)).returning() : await db().insert(paymentConfigurations).values(payload).returning(); await logActivity(admin.id, "payment_configuration.saved", "payment_configurations", record.id); return record; }

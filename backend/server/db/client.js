import { MongoClient, ObjectId } from "mongodb";
import { getEnv } from "../env.js";

const cacheKey = "__radsMongoClientPromise";
let indexesPromise;

function connectionError(error) {
  const safe = new Error("The admin service cannot reach its database. Please try again shortly.");
  safe.statusCode = 503;
  safe.code = "DATABASE_UNAVAILABLE";
  safe.cause = error;
  return safe;
}

async function client() {
  const { mongoUri } = getEnv();
  if (!globalThis[cacheKey]) {
    const mongoClient = new MongoClient(mongoUri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      maxIdleTimeMS: 30_000,
      serverSelectionTimeoutMS: 5_000,
    });
    globalThis[cacheKey] = mongoClient.connect().then(() => mongoClient).catch((error) => {
      globalThis[cacheKey] = undefined;
      throw error;
    });
  }
  try { return await globalThis[cacheKey]; } catch (error) { throw connectionError(error); }
}

async function ensureIndexes(database) {
  if (!indexesPromise) {
    indexesPromise = Promise.all([
      database.collection("admins").createIndex({ loginId: 1 }, { unique: true }),
      database.collection("adminSessions").createIndex({ tokenHash: 1 }, { unique: true }),
      database.collection("adminSessions").createIndex({ adminId: 1 }),
      database.collection("adminSessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      database.collection("donors").createIndex({ emailNormalized: 1 }),
      database.collection("donors").createIndex({ mobileNormalized: 1 }),
      database.collection("campaigns").createIndex({ slug: 1 }, { unique: true }),
      database.collection("events").createIndex({ slug: 1 }, { unique: true }),
      database.collection("programs").createIndex({ slug: 1 }, { unique: true }),
      database.collection("websiteContent").createIndex({ section: 1, contentKey: 1 }, { unique: true }),
      database.collection("galleryCategories").createIndex({ slug: 1 }, { unique: true }),
      database.collection("mediaAssets").createIndex({ cloudinaryPublicId: 1 }, { unique: true }),
      database.collection("donations").createIndex({ paymentReference: 1 }, { unique: true, sparse: true }),
      database.collection("donations").createIndex({ status: 1, donationAt: -1 }),
      database.collection("paymentReceipts").createIndex({ receiptNumber: 1 }, { unique: true }),
      database.collection("paymentReceipts").createIndex({ paymentId: 1 }, { unique: true }),
      database.collection("paymentReceipts").createIndex({ downloadToken: 1 }, { unique: true }),
      database.collection("paymentWebhookEvents").createIndex({ provider: 1, eventId: 1 }, { unique: true }),
      database.collection("activityLogs").createIndex({ createdAt: -1 }),
      database.collection("enquiries").createIndex({ status: 1, createdAt: -1 }),
    ]).catch((error) => { indexesPromise = undefined; throw error; });
  }
  await indexesPromise;
}

export async function db() {
  const mongoClient = await client();
  const database = mongoClient.db(getEnv().mongoDbName);
  try { await ensureIndexes(database); return database; } catch (error) { throw connectionError(error); }
}

export function objectId(value) {
  return ObjectId.isValid(value) ? new ObjectId(value) : null;
}

export function serialize(value) {
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === "object") {
    if (value instanceof ObjectId) return value.toString();
    if (value instanceof Date) return value;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key === "_id" ? "id" : key, serialize(item)]));
  }
  return value;
}

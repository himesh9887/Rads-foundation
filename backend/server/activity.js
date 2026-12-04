import { db } from "./db/client.js";
export async function logActivity(adminId, action, entityType, entityId = null, metadata = {}) {
  await (await db()).collection("activityLogs").insertOne({ adminId, action, entityType, entityId, metadata, createdAt: new Date() });
}

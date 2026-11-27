import { activityLogs } from "./db/schema.js";
import { db } from "./db/client.js";
export async function logActivity(adminId, action, entityType, entityId = null, metadata = {}) { await db().insert(activityLogs).values({ adminId, action, entityType, entityId, metadata }); }

/**
 * Activity logging for the Cloudflare Worker.
 */

import { activityLogs } from "../../server/db/schema.js";
import { db } from "../utils/db.js";

export async function logActivity(env, adminId, action, entityType, entityId = null, metadata = {}) {
  try {
    await db(env).insert(activityLogs).values({ adminId, action, entityType, entityId, metadata });
  } catch (error) {
    // Activity logging failure should not crash the main request
    console.error("Activity log error:", error.message);
  }
}

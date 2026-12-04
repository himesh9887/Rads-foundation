import { eq } from "drizzle-orm";
import { adminUsers, adminSessions } from "../../server/db/schema.js";
import { db } from "../../server/db/client.js";
import { createSession, passwordHash, passwordMatches, requireAdmin } from "../../server/auth.js";
import { bodyJson, json, methodNotAllowed, noStore, withErrors } from "../../server/http.js";
import { changePasswordSchema, parse } from "../../server/validation.js";
import { logActivity } from "../../server/activity.js";
export default withErrors(async (request, response) => { noStore(response); if (request.method !== "POST") return methodNotAllowed(response, ["POST"]); const { admin } = await requireAdmin(request, response, { csrf: true }); const data = parse(changePasswordSchema, await bodyJson(request)); if (!(await passwordMatches(data.currentPassword, admin.passwordHash))) return json(response, 400, { error: "INVALID_CURRENT_PASSWORD", message: "Current password is incorrect." }); await db().transaction(async (tx) => { await tx.update(adminUsers).set({ passwordHash: await passwordHash(data.newPassword), passwordChangeRequired: false, updatedAt: new Date() }).where(eq(adminUsers.id, admin.id)); await tx.update(adminSessions).set({ revokedAt: new Date() }).where(eq(adminSessions.adminId, admin.id)); }); const csrfToken = await createSession(response, admin.id); await logActivity(admin.id, "admin.password_changed", "admin_users", admin.id); json(response, 200, { admin: { id: admin.id, loginId: admin.loginId, role: admin.role, passwordChangeRequired: false }, csrfToken }); });

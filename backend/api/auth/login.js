import { eq } from "drizzle-orm";
import { adminUsers } from "../../server/db/schema.js";
import { db } from "../../server/db/client.js";
import { createSession, loginAllowed, passwordMatches } from "../../server/auth.js";
import { bodyJson, json, methodNotAllowed, noStore, withErrors } from "../../server/http.js";
import { loginSchema, parse } from "../../server/validation.js";
import { logActivity } from "../../server/activity.js";
export default withErrors(async (request, response) => { noStore(response); if (request.method !== "POST") return methodNotAllowed(response, ["POST"]); const finish = loginAllowed(request); const { loginId, password } = parse(loginSchema, await bodyJson(request)); const [admin] = await db().select().from(adminUsers).where(eq(adminUsers.loginId, loginId)).limit(1); if (!admin || !admin.active || !(await passwordMatches(password, admin.passwordHash))) { finish(false); return json(response, 401, { error: "INVALID_CREDENTIALS", message: "Invalid login ID or password." }); } finish(true); const csrfToken = await createSession(response, admin.id); await db().update(adminUsers).set({ lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(adminUsers.id, admin.id)); await logActivity(admin.id, "admin.login", "admin_users", admin.id); return json(response, 200, { admin: { id: admin.id, loginId: admin.loginId, role: admin.role, passwordChangeRequired: admin.passwordChangeRequired }, csrfToken }); });

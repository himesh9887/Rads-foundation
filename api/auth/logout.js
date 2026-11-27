import { requireAdmin, revokeSession } from "../../server/auth.js";
import { json, methodNotAllowed, noStore, withErrors } from "../../server/http.js";
import { logActivity } from "../../server/activity.js";
export default withErrors(async (request, response) => { noStore(response); if (request.method !== "POST") return methodNotAllowed(response, ["POST"]); const { admin, token } = await requireAdmin(request, response, { csrf: true }); await revokeSession(response, token); await logActivity(admin.id, "admin.logout", "admin_users", admin.id); json(response, 204, {}); });

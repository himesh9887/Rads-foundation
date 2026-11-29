import { requireAdmin } from "../../server/auth.js";
import { json, methodNotAllowed, noStore, withErrors } from "../../server/http.js";
export default withErrors(async (request, response) => { noStore(response); if (request.method !== "GET") return methodNotAllowed(response, ["GET"]); const { admin, session } = await requireAdmin(request, response); json(response, 200, { admin: { id: admin.id, loginId: admin.loginId, role: admin.role, passwordChangeRequired: admin.passwordChangeRequired }, csrfToken: session.csrfToken }); });

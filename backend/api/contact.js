import { db } from "../server/db/client.js";
import { bodyJson, json, methodNotAllowed, withErrors } from "../server/http.js";
import { contactSchema, parse } from "../server/validation.js";
const attempts = new Map();
export default withErrors(async (request, response) => { if (request.method !== "POST") return methodNotAllowed(response, ["POST"]); const ip = request.headers["x-forwarded-for"]?.split(",")[0] || "unknown"; const recent = attempts.get(ip) || 0; if (Date.now() - recent < 60_000) return json(response, 429, { error: "RATE_LIMITED", message: "Please wait before sending another message." }); const value = parse(contactSchema, await bodyJson(request)); const now = new Date(); await (await db()).collection("enquiries").insertOne({ ...value, email: value.email.toLowerCase(), mobile: value.mobile || null, status: "new", createdAt: now, updatedAt: now }); attempts.set(ip, Date.now()); json(response, 201, { received: true, message: "Your enquiry has been sent." }); });

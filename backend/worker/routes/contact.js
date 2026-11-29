/**
 * Contact/enquiry form handler: POST /api/contact
 */

import { enquiries } from "../../server/db/schema.js";
import { db } from "../utils/db.js";
import { json, methodNotAllowed, withErrors } from "../utils/response.js";
import { bodyJson } from "../utils/request.js";
import { contactSchema, parse } from "../utils/validation.js";

// In-memory rate limiting per IP (resets on Worker restart)
const contactAttempts = new Map();

export const handleContact = withErrors(async (request, env) => {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);

  const ip =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0].trim() ||
    "unknown";

  const lastAttempt = contactAttempts.get(ip) || 0;
  if (Date.now() - lastAttempt < 60_000) {
    return json(429, { error: "RATE_LIMITED", message: "Please wait before sending another message." });
  }

  const body = await bodyJson(request);
  const value = parse(contactSchema, body);

  await db(env).insert(enquiries).values({
    ...value,
    email: value.email.toLowerCase(),
    mobile: value.mobile || null,
  });

  contactAttempts.set(ip, Date.now());
  return json(201, { received: true, message: "Your enquiry has been sent." });
});

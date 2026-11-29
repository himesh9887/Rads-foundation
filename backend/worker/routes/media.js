/**
 * Media signature endpoint: POST /api/media/signature
 * Generates a Cloudinary signed upload signature.
 * No Node.js crypto — uses Web Crypto API (SubtleCrypto) SHA-1.
 */

import { requireAdmin } from "../auth/session.js";
import { getCloudinaryEnv } from "../utils/env.js";
import { json, methodNotAllowed, withErrors } from "../utils/response.js";
import { bodyJson } from "../utils/request.js";

async function sha1hex(message) {
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const handleMedia = withErrors(async (request, env, pathname) => {
  const sub = pathname.replace("/api/media/", "");

  if (sub === "signature") {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    await requireAdmin(request, env, { csrf: true });

    const body = await bodyJson(request);
    const type = body.type === "video" ? "video" : "image";
    const config = getCloudinaryEnv(env);

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `rads/${type}s`;
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}`;
    const signature = await sha1hex(`${paramsToSign}${config.cloudinary.apiSecret}`);

    return json(200, {
      timestamp,
      folder,
      signature,
      apiKey: config.cloudinary.apiKey,
      cloudName: config.cloudinary.cloudName,
      resourceType: type,
      maxBytes: type === "video" ? config.maxVideoBytes : config.maxImageBytes,
    });
  }

  return json(404, { error: "NOT_FOUND", message: "Media endpoint not found." });
});

/**
 * Request parsing helpers for the Cloudflare Worker.
 */

import { throwError } from "./response.js";

export async function bodyJson(request) {
  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.includes("application/json")) {
    return {};
  }
  try {
    const text = await request.text();
    return text ? JSON.parse(text) : {};
  } catch {
    throwError("Invalid JSON body.", 400, "PARSE_ERROR");
  }
}

export function getQuery(url) {
  const params = {};
  for (const [key, value] of url.searchParams.entries()) {
    params[key] = value;
  }
  return params;
}

export function getPathSegments(pathname, prefix) {
  return pathname.slice(prefix.length).split("/").filter(Boolean);
}

export function parsePagination(query) {
  const page = Math.max(1, Number(query.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize || 25)));
  return { page, pageSize };
}

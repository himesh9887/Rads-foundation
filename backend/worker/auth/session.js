/**
 * Authentication middleware for the Cloudflare Worker.
 * Uses Web Crypto API (available in Workers) for secure operations.
 * No Node.js crypto or bcrypt — uses SubtleCrypto.
 */

import { and, eq, gt, isNull } from "drizzle-orm";
import { adminSessions, adminUsers } from "../../server/db/schema.js";
import { db } from "../utils/db.js";
import { getAllowedOrigins, getEnv, isLocalFallbackMode } from "../utils/env.js";
import { verifyLocalSession } from "../utils/localAuthStore.js";
import { throwError } from "../utils/response.js";
import { passwordHash, passwordMatches, randomBase64url, sha256hex } from "./crypto.js";

export { passwordHash, passwordMatches };

export const SESSION_COOKIE = "rads_admin_session";
export const SESSION_MAX_AGE = 60 * 60 * 2; // 2 hours server-side expiry

// In-memory brute-force map (resets on Worker restart — acceptable for free tier)
const loginAttempts = new Map();

// --- Cookie helpers ---

export function parseCookies(request) {
  const cookieHeader = request.headers.get("Cookie") || "";
  return Object.fromEntries(
    cookieHeader
      .split(";")
      .map((part) => part.trim().split(/=(.*)/s))
      .filter(([key]) => key)
      .map(([key, value]) => [key.trim(), decodeURIComponent(value || "")])
  );
}

export function buildSetCookie(value, maxAge, isProduction) {
  const maxAgePart = maxAge === null || maxAge === undefined ? "" : `; Max-Age=${maxAge}`;
  const flags = `Path=/; HttpOnly; SameSite=Strict${maxAgePart}${isProduction ? "; Secure" : ""}`;
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; ${flags}`;
}

// --- CSRF / origin check ---

export function originAllowed(request, env) {
  const origin = request.headers.get("Origin")?.replace(/\/$/, "");
  if (!origin) return true; // same-origin requests don't send Origin
  if (isLocalFallbackMode(env)) {
    try {
      const { hostname } = new URL(origin);
      return ["localhost", "127.0.0.1", "::1"].includes(hostname);
    } catch {
      return false;
    }
  }
  getEnv(env);
  return getAllowedOrigins(env).includes(origin);
}

// --- Brute-force protection ---

export function checkLoginAllowed(request) {
  const ip =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0].trim() ||
    "unknown";
  const now = Date.now();
  const record = loginAttempts.get(ip) || { count: 0, reset: now + 15 * 60_000 };
  if (record.reset < now) {
    loginAttempts.delete(ip);
    return { ip, allowed: true, record: { count: 0, reset: now + 15 * 60_000 } };
  }
  if (record.count >= 8) {
    throwError("Too many login attempts. Please try again later.", 429, "RATE_LIMITED");
  }
  return { ip, allowed: true, record };
}

export function recordLoginAttempt(ip, record, success) {
  if (success) {
    loginAttempts.delete(ip);
  } else {
    loginAttempts.set(ip, { ...record, count: record.count + 1 });
  }
}

// --- Session management ---

export async function createSession(env, adminId, isProduction) {
  const token = randomBase64url();
  const csrfToken = randomBase64url();
  const tokenHash = await sha256hex(token);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000);
  await db(env).insert(adminSessions).values({ adminId, tokenHash, csrfToken, expiresAt });
  // Session-only cookie (no Max-Age) so closing the browser always ends login
  const cookie = buildSetCookie(token, null, isProduction);
  return { cookie, csrfToken };
}

export function isLocalAdminBypass(env) {
  if (isLocalFallbackMode(env)) {
    return env?.LOCAL_ADMIN_BYPASS === "true";
  }
  return getEnv(env).localAdminBypass;
}

async function localDevelopmentAdmin(env) {
  const [admin] = await db(env)
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.active, true))
    .limit(1);

  if (!admin) {
    throwError("Local admin bypass requires an active admin user.", 503, "LOCAL_ADMIN_UNAVAILABLE");
  }

  return admin;
}

export async function requireAdmin(request, env, options = {}) {
  const { csrf = false } = options;
  if (isLocalFallbackMode(env)) {
    if (env?.LOCAL_ADMIN_BYPASS === "true") {
      return {
        admin: {
          id: "00000000-0000-0000-0000-000000000001",
          loginId: "local-admin",
          role: "admin",
          passwordChangeRequired: false,
        },
        session: { csrfToken: "local-development-bypass" },
        token: null,
      };
    }

    const cookies = parseCookies(request);
    const token = cookies[SESSION_COOKIE];
    const row = await verifyLocalSession(env, token);
    if (!row) throwError("Authentication is required.", 401, "UNAUTHENTICATED");

    if (csrf) {
      const csrfHeader = request.headers.get("X-CSRF-Token");
      if (!originAllowed(request, env) || csrfHeader !== row.session.csrfToken) {
        throwError("The request could not be verified.", 403, "CSRF_REJECTED");
      }
    }

    return { admin: row.admin, session: row.session, token };
  }

  // Strictly opt-in local development convenience. It never creates a
  // session, cookie, user, role, or database record, and production cannot
  // activate it because isLocalAdminBypass is fail-closed there.
  if (isLocalAdminBypass(env)) {
    const admin = await localDevelopmentAdmin(env);
    return { admin, session: { csrfToken: "local-development-bypass" }, token: null };
  }

  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE];
  if (!token) throwError("Authentication is required.", 401, "UNAUTHENTICATED");

  const tokenHash = await sha256hex(token);
  const [row] = await db(env)
    .select({ session: adminSessions, admin: adminUsers })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.adminId, adminUsers.id))
    .where(
      and(
        eq(adminSessions.tokenHash, tokenHash),
        isNull(adminSessions.revokedAt),
        gt(adminSessions.expiresAt, new Date()),
        eq(adminUsers.active, true)
      )
    )
    .limit(1);

  if (!row) throwError("Authentication is required.", 401, "UNAUTHENTICATED");

  if (csrf) {
    const csrfHeader = request.headers.get("X-CSRF-Token");
    if (!originAllowed(request, env) || csrfHeader !== row.session.csrfToken) {
      throwError("The request could not be verified.", 403, "CSRF_REJECTED");
    }
  }

  return { admin: row.admin, session: row.session, token };
}

export async function revokeSession(env, token) {
  if (!token) return;
  const tokenHash = await sha256hex(token);
  await db(env).update(adminSessions).set({ revokedAt: new Date() }).where(eq(adminSessions.tokenHash, tokenHash));
}

export function clearSessionCookie(isProduction) {
  return buildSetCookie("", 0, isProduction);
}

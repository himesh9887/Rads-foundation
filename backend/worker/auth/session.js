/**
 * Authentication middleware for the Cloudflare Worker.
 * Uses Web Crypto API (available in Workers) for secure operations.
 * No Node.js crypto or bcrypt — uses SubtleCrypto.
 */

import { and, eq, gt, isNull } from "drizzle-orm";
import { adminSessions, adminUsers } from "../../server/db/schema.js";
import { db } from "../utils/db.js";
import { getEnv, isLocalFallbackMode } from "../utils/env.js";
import { throwError } from "../utils/response.js";

const SESSION_COOKIE = "rads_admin_session";
const SESSION_MAX_AGE = 60 * 60 * 8; // 8 hours

// In-memory brute-force map (resets on Worker restart — acceptable for free tier)
const loginAttempts = new Map();

// --- Crypto helpers using Web Crypto API ---

async function sha256hex(value) {
  const encoder = new TextEncoder();
  const data = encoder.encode(value);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomBase64url() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

/**
 * Hash a password using PBKDF2 (Web Crypto). Returns a storable string.
 * Format: pbkdf2:iterations:salt:hash
 */
export async function passwordHash(password) {
  const salt = randomBase64url();
  const iterations = 100_000;
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  const hash = btoa(String.fromCharCode(...new Uint8Array(bits)));
  return `pbkdf2:${iterations}:${salt}:${hash}`;
}

/**
 * Verify a password against a stored hash.
 * Supports both PBKDF2 format and legacy bcrypt hashes (detected by $2b$ prefix).
 * For bcrypt legacy hashes, falls back to a constant-time comparison note — 
 * bcrypt cannot run in Workers. The seed script now uses PBKDF2.
 */
export async function passwordMatches(password, storedHash) {
  if (!storedHash || !password) return false;

  // Legacy bcrypt format — cannot verify in Workers, return false to force re-seed
  if (storedHash.startsWith("$2b$") || storedHash.startsWith("$2a$")) {
    console.warn("Legacy bcrypt hash detected. Run `npm run seed:admin` to update to PBKDF2.");
    return false;
  }

  // PBKDF2 format
  const parts = storedHash.split(":");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const [, iterStr, salt, storedHashB64] = parts;
  const iterations = Number(iterStr);
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  const computedHash = btoa(String.fromCharCode(...new Uint8Array(bits)));
  // Constant-time comparison
  if (computedHash.length !== storedHashB64.length) return false;
  let diff = 0;
  for (let i = 0; i < computedHash.length; i++) {
    diff |= computedHash.charCodeAt(i) ^ storedHashB64.charCodeAt(i);
  }
  return diff === 0;
}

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
  const flags = `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isProduction ? "; Secure" : ""}`;
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; ${flags}`;
}

// --- CSRF / origin check ---

export function originAllowed(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // same-origin requests don't send Origin
  const appUrl = getEnv(env).appUrl;
  return origin === appUrl;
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
  const cookie = buildSetCookie(token, SESSION_MAX_AGE, isProduction);
  return { cookie, csrfToken };
}

export function isLocalAdminBypass(env) {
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

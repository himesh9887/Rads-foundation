import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, isNull } from "drizzle-orm";
import { adminSessions, adminUsers } from "./db/schema.js";
import { db } from "./db/client.js";
import { getEnv } from "./env.js";

const SESSION_COOKIE = "rads_admin_session";
const maxAge = 60 * 60 * 8;
const attempts = new Map();
const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");
const random = () => crypto.randomBytes(32).toString("base64url");

function cookies(request) { return Object.fromEntries((request.headers.cookie || "").split(";").map((part) => part.trim().split(/=(.*)/s)).filter(([key]) => key).map(([key, value]) => [key, decodeURIComponent(value || "")])); }
function cookie(value, expiry = maxAge) { return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${expiry}${process.env.VERCEL ? "; Secure" : ""}`; }
function originAllowed(request) { const origin = request.headers.origin; return !origin || origin === getEnv().appUrl; }
function reject(statusCode, code, message) { const error = new Error(message); error.statusCode = statusCode; error.code = code; throw error; }

export function loginAllowed(request) {
  const key = request.headers["x-forwarded-for"]?.split(",")[0] || request.socket?.remoteAddress || "unknown";
  const current = attempts.get(key) || { count: 0, reset: Date.now() + 15 * 60_000 };
  if (current.reset < Date.now()) { attempts.delete(key); return () => {}; }
  if (current.count >= 8) reject(429, "RATE_LIMITED", "Too many login attempts. Please try again later.");
  return (successful) => { if (successful) attempts.delete(key); else attempts.set(key, { ...current, count: current.count + 1 }); };
}

export async function createSession(response, adminId) {
  const token = random(); const csrfToken = random(); const expiresAt = new Date(Date.now() + maxAge * 1000);
  await db().insert(adminSessions).values({ adminId, tokenHash: hash(token), csrfToken, expiresAt });
  response.setHeader("Set-Cookie", cookie(token));
  return csrfToken;
}

export async function requireAdmin(request, response, { csrf = false } = {}) {
  const token = cookies(request)[SESSION_COOKIE];
  if (!token) reject(401, "UNAUTHENTICATED", "Authentication is required.");
  const [session] = await db().select({ session: adminSessions, admin: adminUsers }).from(adminSessions).innerJoin(adminUsers, eq(adminSessions.adminId, adminUsers.id)).where(and(eq(adminSessions.tokenHash, hash(token)), isNull(adminSessions.revokedAt), gt(adminSessions.expiresAt, new Date()), eq(adminUsers.active, true))).limit(1);
  if (!session) reject(401, "UNAUTHENTICATED", "Authentication is required.");
  if (csrf && (!originAllowed(request) || request.headers["x-csrf-token"] !== session.session.csrfToken)) reject(403, "CSRF_REJECTED", "The request could not be verified.");
  return { admin: session.admin, session: session.session, token };
}

export async function revokeSession(response, token) { if (token) await db().update(adminSessions).set({ revokedAt: new Date() }).where(eq(adminSessions.tokenHash, hash(token))); response.setHeader("Set-Cookie", cookie("", 0)); }
export async function passwordHash(value) { return bcrypt.hash(value, 12); }
export async function passwordMatches(value, valueHash) { return bcrypt.compare(value, valueHash); }

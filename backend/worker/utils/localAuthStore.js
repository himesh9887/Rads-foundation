/**
 * Local R2-backed single-admin authentication & session store for local
 * development when Neon DATABASE_URL is not configured.
 * Never activated in production.
 */

import { passwordHash, passwordMatches, randomBase64url, sha256hex } from "../auth/crypto.js";
import { throwError } from "./response.js";

const AUTH_DB_KEY = "_db/auth.json";
const SESSION_MAX_AGE = 60 * 60 * 8; // 8 hours
const LOCAL_ADMIN_ID = "00000000-0000-0000-0000-000000000001";

function configuredLocalCredentials(env) {
  return {
    loginId: String(env?.ADMIN_LOGIN_ID || "admin@gmail.com").trim().toLowerCase(),
    password: String(env?.ADMIN_INITIAL_PASSWORD || "admin@123"),
  };
}

async function readAuthState(bucket) {
  const obj = await bucket.get(AUTH_DB_KEY);
  if (!obj) return { users: [], sessions: [] };
  try {
    const data = await obj.json();
    return {
      users: Array.isArray(data?.users) ? data.users : [],
      sessions: Array.isArray(data?.sessions) ? data.sessions : [],
    };
  } catch {
    return { users: [], sessions: [] };
  }
}

async function writeAuthState(bucket, state) {
  const now = Date.now();
  const activeSessions = state.sessions.filter(
    (s) => !s.revokedAt && new Date(s.expiresAt).getTime() > now
  );
  await bucket.put(
    AUTH_DB_KEY,
    JSON.stringify({ users: state.users, sessions: activeSessions }),
    { httpMetadata: { contentType: "application/json" } }
  );
}

async function ensureSingleLocalAdmin(env, state) {
  const { loginId, password } = configuredLocalCredentials(env);
  const existing = state.users.length === 1 && state.users[0]?.loginId?.toLowerCase() === loginId
    ? state.users[0]
    : null;

  if (existing && (await passwordMatches(password, existing.passwordHash))) {
    return state;
  }

  const now = new Date().toISOString();
  const singleAdmin = {
    id: LOCAL_ADMIN_ID,
    loginId,
    passwordHash: await passwordHash(password),
    role: "admin",
    active: true,
    passwordChangeRequired: false,
    lastLoginAt: existing?.lastLoginAt || null,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  // Enforce single allowed admin account and revoke any sessions for removed users.
  const next = {
    users: [singleAdmin],
    sessions: state.sessions.filter((s) => s.adminId === LOCAL_ADMIN_ID),
  };
  await writeAuthState(env.LOCAL_MEDIA, next);
  return next;
}

function createSessionRecord(adminId) {
  const token = randomBase64url();
  const csrfToken = randomBase64url();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();
  return { token, csrfToken, adminId, expiresAt };
}

export async function loginLocalAdmin(env, { loginId, password }) {
  const cleanId = String(loginId || "").trim().toLowerCase();
  const cleanPassword = String(password || "");
  if (!cleanId || !cleanPassword) {
    throwError("Enter your admin email and password.", 400);
  }

  const state = await ensureSingleLocalAdmin(env, await readAuthState(env.LOCAL_MEDIA));
  const user = state.users.find((u) => u.active && u.loginId.toLowerCase() === cleanId);
  if (!user || !(await passwordMatches(cleanPassword, user.passwordHash))) {
    return null;
  }

  const now = new Date().toISOString();
  const updatedUser = { ...user, lastLoginAt: now, updatedAt: now };

  const sessionInit = createSessionRecord(user.id);
  const tokenHash = await sha256hex(sessionInit.token);
  const sessionRow = {
    id: crypto.randomUUID(),
    adminId: user.id,
    tokenHash,
    csrfToken: sessionInit.csrfToken,
    expiresAt: sessionInit.expiresAt,
    revokedAt: null,
    createdAt: now,
  };

  await writeAuthState(env.LOCAL_MEDIA, {
    users: [updatedUser],
    sessions: [...state.sessions, sessionRow],
  });

  return { admin: updatedUser, token: sessionInit.token, csrfToken: sessionInit.csrfToken };
}

export async function verifyLocalSession(env, token) {
  if (!token) return null;
  const state = await ensureSingleLocalAdmin(env, await readAuthState(env.LOCAL_MEDIA));
  const tokenHash = await sha256hex(token);
  const now = Date.now();

  const session = state.sessions.find(
    (s) => s.tokenHash === tokenHash && !s.revokedAt && new Date(s.expiresAt).getTime() > now
  );
  if (!session) return null;

  const admin = state.users.find((u) => u.id === session.adminId && u.active);
  if (!admin) return null;

  return { admin, session };
}

export async function revokeLocalSession(env, token) {
  if (!token) return;
  const state = await readAuthState(env.LOCAL_MEDIA);
  const tokenHash = await sha256hex(token);
  const now = new Date().toISOString();
  const sessions = state.sessions.map((s) =>
    s.tokenHash === tokenHash ? { ...s, revokedAt: now } : s
  );
  await writeAuthState(env.LOCAL_MEDIA, { ...state, sessions });
}

export async function resetLocalAuthState(env) {
  const empty = { users: [], sessions: [] };
  return ensureSingleLocalAdmin(env, empty);
}

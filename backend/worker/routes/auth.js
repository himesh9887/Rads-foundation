/**
 * Auth route handler: /api/auth/*
 */

import { eq } from "drizzle-orm";
import { adminUsers } from "../../server/db/schema.js";
import { db } from "../utils/db.js";
import { getEnv, isLocalFallbackMode } from "../utils/env.js";
import {
  buildSetCookie,
  checkLoginAllowed,
  clearSessionCookie,
  createSession,
  isLocalAdminBypass,
  originAllowed,
  parseCookies,
  passwordHash,
  passwordMatches,
  recordLoginAttempt,
  requireAdmin,
  revokeSession,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "../auth/session.js";
import {
  loginLocalAdmin,
  revokeLocalSession,
} from "../utils/localAuthStore.js";
import { logActivity } from "../utils/activity.js";
import { json, methodNotAllowed, throwError, withErrors } from "../utils/response.js";
import { bodyJson } from "../utils/request.js";
import { loginSchema, changePasswordSchema, parse } from "../utils/validation.js";

function sanitizeAdmin(admin) {
  return {
    id: admin.id,
    loginId: admin.loginId,
    role: admin.role,
    passwordChangeRequired: Boolean(admin.passwordChangeRequired),
  };
}

function authCookieResponse(admin, cookie, csrfToken, status = 200) {
  return new Response(
    JSON.stringify({
      admin: sanitizeAdmin(admin),
      csrfToken,
    }),
    {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Set-Cookie": cookie,
      },
    }
  );
}

async function handleLocalAuth(request, env, sub) {
  if (sub === "login") {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    const { ip, record } = checkLoginAllowed(request);
    const body = await bodyJson(request);
    const { loginId, password } = parse(loginSchema, body);
    const result = await loginLocalAdmin(env, { loginId, password });
    if (!result) {
      recordLoginAttempt(ip, record, false);
      return json(401, { error: "INVALID_CREDENTIALS", message: "Invalid email or password." });
    }
    recordLoginAttempt(ip, record, true);
    const cookie = buildSetCookie(result.token, SESSION_MAX_AGE, false);
    return authCookieResponse(result.admin, cookie, result.csrfToken, 200);
  }

  if (sub === "me" || sub === "session") {
    if (request.method !== "GET") return methodNotAllowed(["GET"]);
    const { admin, session } = await requireAdmin(request, env);
    return json(200, { admin: sanitizeAdmin(admin), csrfToken: session.csrfToken });
  }

  if (sub === "logout") {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    if (!originAllowed(request, env)) {
      throwError("The request could not be verified.", 403, "CSRF_REJECTED");
    }
    const token = parseCookies(request)[SESSION_COOKIE];
    if (token) {
      await revokeLocalSession(env, token).catch(() => {});
    }
    return new Response(null, {
      status: 204,
      headers: { "Set-Cookie": clearSessionCookie(false), "Cache-Control": "no-store" },
    });
  }

  if (sub === "change-password") {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    throwError("Password changes are disabled for the fixed local admin account.", 403, "LOCAL_ADMIN_FIXED");
  }

  return json(404, { error: "NOT_FOUND", message: "Auth endpoint not found." });
}

export const handleAuth = withErrors(async (request, env, pathname) => {
  const sub = pathname.replace("/api/auth/", "");

  if (isLocalFallbackMode(env)) {
    return handleLocalAuth(request, env, sub);
  }

  const { isProduction } = getEnv(env);

  // POST /api/auth/login
  if (sub === "login") {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    if (isLocalAdminBypass(env)) {
      const { admin, session } = await requireAdmin(request, env);
      return json(200, { admin: sanitizeAdmin(admin), csrfToken: session.csrfToken });
    }
    const { ip, record } = checkLoginAllowed(request);
    const body = await bodyJson(request);
    const { loginId, password } = parse(loginSchema, body);

    const [admin] = await db(env)
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.loginId, loginId))
      .limit(1);

    if (!admin || !admin.active || !(await passwordMatches(password, admin.passwordHash))) {
      recordLoginAttempt(ip, record, false);
      return json(401, { error: "INVALID_CREDENTIALS", message: "Invalid login ID or password." });
    }

    recordLoginAttempt(ip, record, true);
    const { cookie, csrfToken } = await createSession(env, admin.id, isProduction);

    await db(env)
      .update(adminUsers)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(adminUsers.id, admin.id));

    await logActivity(env, admin.id, "admin.login", "admin_users", admin.id);

    return authCookieResponse(admin, cookie, csrfToken, 200);
  }

  // GET /api/auth/me (alias /api/auth/session)
  if (sub === "me" || sub === "session") {
    if (request.method !== "GET") return methodNotAllowed(["GET"]);
    const { admin, session } = await requireAdmin(request, env);
    return json(200, { admin: sanitizeAdmin(admin), csrfToken: session.csrfToken });
  }

  // POST /api/auth/logout
  // Always revoke any existing session cookie and clear it from the browser
  // (never silently leave the cookie active when a CSRF token is stale).
  if (sub === "logout") {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    if (!originAllowed(request, env)) {
      throwError("The request could not be verified.", 403, "CSRF_REJECTED");
    }
    const token = parseCookies(request)[SESSION_COOKIE];
    if (token) {
      try {
        const { admin } = await requireAdmin(request, env);
        await revokeSession(env, token);
        await logActivity(env, admin.id, "admin.logout", "admin_users", admin.id);
      } catch {
        await revokeSession(env, token).catch(() => {});
      }
    }
    return new Response(null, {
      status: 204,
      headers: { "Set-Cookie": clearSessionCookie(isProduction), "Cache-Control": "no-store" },
    });
  }

  // POST /api/auth/change-password
  if (sub === "change-password") {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    if (isLocalAdminBypass(env)) {
      throwError("Password changes are disabled while the local admin bypass is enabled.", 403, "LOCAL_ADMIN_BYPASS");
    }
    const { admin, token } = await requireAdmin(request, env, { csrf: true });
    const body = await bodyJson(request);
    const { currentPassword, newPassword } = parse(changePasswordSchema, body);

    const [fresh] = await db(env)
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.id, admin.id))
      .limit(1);

    if (!(await passwordMatches(currentPassword, fresh.passwordHash))) {
      throwError("Current password is incorrect.", 400, "INVALID_PASSWORD");
    }

    const newHash = await passwordHash(newPassword);
    await db(env)
      .update(adminUsers)
      .set({ passwordHash: newHash, passwordChangeRequired: false, updatedAt: new Date() })
      .where(eq(adminUsers.id, admin.id));

    await revokeSession(env, token);
    const { cookie, csrfToken } = await createSession(env, admin.id, isProduction);
    await logActivity(env, admin.id, "admin.password_changed", "admin_users", admin.id);

    return authCookieResponse(
      { ...admin, passwordChangeRequired: false },
      cookie,
      csrfToken,
      200
    );
  }

  return json(404, { error: "NOT_FOUND", message: "Auth endpoint not found." });
});

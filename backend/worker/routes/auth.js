/**
 * Auth route handler: /api/auth/*
 */

import { eq } from "drizzle-orm";
import { adminUsers } from "../../server/db/schema.js";
import { db } from "../utils/db.js";
import { getEnv } from "../utils/env.js";
import {
  checkLoginAllowed,
  createSession,
  isLocalAdminBypass,
  passwordMatches,
  recordLoginAttempt,
  requireAdmin,
  revokeSession,
  clearSessionCookie,
  passwordHash,
} from "../auth/session.js";
import { logActivity } from "../utils/activity.js";
import { json, methodNotAllowed, throwError, withErrors } from "../utils/response.js";
import { bodyJson } from "../utils/request.js";
import { loginSchema, changePasswordSchema, parse } from "../utils/validation.js";

export const handleAuth = withErrors(async (request, env, pathname) => {
  const { isProduction } = getEnv(env);
  const sub = pathname.replace("/api/auth/", "");

  // POST /api/auth/login
  if (sub === "login") {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    if (isLocalAdminBypass(env)) {
      const { admin, session } = await requireAdmin(request, env);
      return json(200, {
        admin: {
          id: admin.id,
          loginId: admin.loginId,
          role: admin.role,
          passwordChangeRequired: admin.passwordChangeRequired,
        },
        csrfToken: session.csrfToken,
      });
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

    return new Response(
      JSON.stringify({
        admin: {
          id: admin.id,
          loginId: admin.loginId,
          role: admin.role,
          passwordChangeRequired: admin.passwordChangeRequired,
        },
        csrfToken,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "Set-Cookie": cookie,
        },
      }
    );
  }

  // GET /api/auth/me (alias /api/auth/session)
  if (sub === "me" || sub === "session") {
    if (request.method !== "GET") return methodNotAllowed(["GET"]);
    const { admin, session } = await requireAdmin(request, env);
    return json(200, {
      admin: {
        id: admin.id,
        loginId: admin.loginId,
        role: admin.role,
        passwordChangeRequired: admin.passwordChangeRequired,
      },
      csrfToken: session.csrfToken,
    });
  }

  // POST /api/auth/logout
  if (sub === "logout") {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    if (isLocalAdminBypass(env)) {
      return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    }
    const { admin, token } = await requireAdmin(request, env, { csrf: true });
    await revokeSession(env, token);
    await logActivity(env, admin.id, "admin.logout", "admin_users", admin.id);
    const clearCookie = clearSessionCookie(isProduction);
    return new Response(null, {
      status: 204,
      headers: { "Set-Cookie": clearCookie, "Cache-Control": "no-store" },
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

    // Revoke old session, create new one
    await revokeSession(env, token);
    const { cookie, csrfToken } = await createSession(env, admin.id, isProduction);
    await logActivity(env, admin.id, "admin.password_changed", "admin_users", admin.id);

    return new Response(
      JSON.stringify({
        admin: { id: admin.id, loginId: admin.loginId, role: admin.role, passwordChangeRequired: false },
        csrfToken,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "Set-Cookie": cookie,
        },
      }
    );
  }

  return json(404, { error: "NOT_FOUND", message: "Auth endpoint not found." });
});

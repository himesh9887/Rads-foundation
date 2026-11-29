import assert from "node:assert/strict";
import test from "node:test";
import { buildSetCookie, parseCookies, passwordHash, passwordMatches } from "../worker/auth/session.js";
import { getEnv } from "../worker/utils/env.js";

test("Worker password hashes verify only the matching password", async () => {
  const hash = await passwordHash("StrongPassword123");
  assert.match(hash, /^pbkdf2:100000:/);
  assert.equal(await passwordMatches("StrongPassword123", hash), true);
  assert.equal(await passwordMatches("WrongPassword123", hash), false);
});

test("admin session cookie is HttpOnly and SameSite strict", () => {
  const cookie = buildSetCookie("token-value", 60, true);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Secure/);
  assert.deepEqual(parseCookies(new Request("https://example.test", { headers: { Cookie: "one=1; two=second%20value" } })), {
    one: "1",
    two: "second value",
  });
});

test("local admin bypass is explicit and cannot activate in production", () => {
  const common = {
    DATABASE_URL: "postgresql://user:password@example.test/database",
    SESSION_SECRET: "a-session-secret-that-is-longer-than-thirty-two-characters",
    APP_URL: "http://localhost:5173",
    LOCAL_ADMIN_BYPASS: "true",
  };
  assert.equal(getEnv({ ...common, ENVIRONMENT: "development" }).localAdminBypass, true);
  assert.equal(getEnv({ ...common, ENVIRONMENT: "production" }).localAdminBypass, false);
  assert.equal(getEnv({ ...common, ENVIRONMENT: "development", LOCAL_ADMIN_BYPASS: "false" }).localAdminBypass, false);
});

test("local Neon proxy is disabled unless separately opted in", () => {
  const common = {
    DATABASE_URL: "postgresql://user:password@example.test/database",
    SESSION_SECRET: "a-session-secret-that-is-longer-than-thirty-two-characters",
    APP_URL: "http://localhost:5173",
    NEON_HTTP_PROXY_URL: "http://127.0.0.1:3031/sql",
  };
  assert.equal(getEnv({ ...common, ENVIRONMENT: "development" }).localNeonProxyEnabled, false);
  assert.equal(getEnv({ ...common, ENVIRONMENT: "development", LOCAL_NEON_PROXY_ENABLED: "true" }).localNeonProxyEnabled, true);
  assert.equal(getEnv({ ...common, ENVIRONMENT: "production", LOCAL_NEON_PROXY_ENABLED: "true" }).localNeonProxyEnabled, false);
});

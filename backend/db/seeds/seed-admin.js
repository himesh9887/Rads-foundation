/**
 * Admin seeder script – uses PBKDF2 (Web Crypto compatible, no bcrypt dependency).
 * Run with: npm run seed:admin  (from project root)
 * which calls: node --env-file=.env backend/db/seeds/seed-admin.js
 *
 * This script runs in Node.js (not Workers), so we use the global Web Crypto API
 * available in Node.js >= 19 (we're on Node 24).
 */

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import { adminUsers } from "../../server/db/schema.js";

// --- PBKDF2 password hash using Node's built-in Web Crypto ---
async function hashPassword(password) {
  const salt = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  const iterations = 100_000;
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  const hash = Buffer.from(bits).toString("base64");
  return `pbkdf2:${iterations}:${salt}:${hash}`;
}

const databaseUrl = process.env.DATABASE_URL;
const loginId = process.env.ADMIN_LOGIN_ID?.trim();
const password = process.env.ADMIN_INITIAL_PASSWORD;

if (!databaseUrl) {
  console.error("ERROR: DATABASE_URL is not set in .env");
  process.exitCode = 1;
} else if (!loginId || !password || password.length < 8) {
  console.error("ERROR: ADMIN_LOGIN_ID and ADMIN_INITIAL_PASSWORD (at least 8 characters) are required in .env");
  process.exitCode = 1;
} else {
  const sql = neon(databaseUrl);
  const db = drizzle({ client: sql, schema: { adminUsers } });

  const [existing] = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.loginId, loginId))
    .limit(1);

  if (existing && process.env.ADMIN_SEED_ALLOW_RESET === "true") {
    const passwordHashValue = await hashPassword(password);
    await db
      .update(adminUsers)
      .set({
        passwordHash: passwordHashValue,
        role: "admin",
        active: true,
        passwordChangeRequired: false,
        updatedAt: new Date(),
      })
      .where(eq(adminUsers.id, existing.id));
    console.log("✓ Admin credentials updated (PBKDF2 hash).");
  } else if (existing) {
    console.log("Admin account already exists. No credentials were changed.");
    console.log("Set ADMIN_SEED_ALLOW_RESET=true only for an authorized initial-password repair.");
  } else {
    const passwordHashValue = await hashPassword(password);
    await db.insert(adminUsers).values({
      loginId,
      passwordHash: passwordHashValue,
      role: "admin",
      active: true,
      // The seed password is one-time; the authenticated flow requires a replacement.
      passwordChangeRequired: true,
    });
    console.log("✓ Admin account created (PBKDF2 hash).");
  }
  console.log("Done. You can now log in at /admin/login");
}

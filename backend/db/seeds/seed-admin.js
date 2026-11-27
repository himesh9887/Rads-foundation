import { eq } from "drizzle-orm";
import { db } from "../../server/db/client.js";
import { adminUsers } from "../../server/db/schema.js";
import { passwordHash } from "../../server/auth.js";

const loginId = process.env.ADMIN_LOGIN_ID?.trim();
const password = process.env.ADMIN_INITIAL_PASSWORD;
if (!loginId || !password || password.length < 12) {
  console.error("ADMIN_LOGIN_ID and an ADMIN_INITIAL_PASSWORD of at least 12 characters are required.");
  process.exitCode = 1;
} else {
  const [existing] = await db().select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.loginId, loginId)).limit(1);
  if (existing) console.log("Initial admin already exists; no changes made.");
  else { await db().insert(adminUsers).values({ loginId, passwordHash: await passwordHash(password), role: "admin" }); console.log("Initial admin account created."); }
}

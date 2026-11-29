/**
 * Database connectivity check script.
 * Run with: npm run db:check  (from project root)
 * which calls: node --env-file=.env backend/scripts/check-database.js
 */

import { neon } from "@neondatabase/serverless";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error("ERROR: DATABASE_URL is not set in .env");
  process.exitCode = 1;
} else {
  try {
    const sql = neon(databaseUrl);
    const tables = await sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `;

    const adminExists = await sql`
      SELECT COUNT(*) as count FROM admin_users
    `.catch(() => [{ count: 0 }]);

    console.log("✓ Neon connection verified.");
    console.log(`✓ Public tables found: ${tables.length}.`);
    if (tables.length) {
      console.log("  Tables:", tables.map(({ table_name }) => table_name).join(", "));
    } else {
      console.log("  ⚠ No tables found. Run: npm run db:migrate");
    }
    console.log(`✓ Admin users in database: ${adminExists[0].count}`);
    if (Number(adminExists[0].count) === 0) {
      console.log("  ⚠ No admin users. Run: npm run seed:admin");
    }
  } catch (error) {
    console.error("✗ Database connection failed:", error.message);
    process.exitCode = 1;
  }
}

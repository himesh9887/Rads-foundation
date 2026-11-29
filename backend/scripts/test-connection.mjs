// Quick DB test
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
try {
  const r = await sql`SELECT current_database() as db, now() as ts`;
  console.log("Connected to:", r[0].db, "at", r[0].ts);
  const tables = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name`;
  console.log("Tables:", tables.length, tables.map(t=>t.table_name).join(", "));
} catch(e) {
  console.error("FAILED:", e.message, e.cause?.message || "");
  process.exitCode = 1;
}

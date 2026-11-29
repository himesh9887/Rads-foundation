/**
 * Read-only authentication database diagnostic.
 *
 * It deliberately never prints DATABASE_URL, password_hash, or a password.
 * Run with: node --env-file=.env backend/scripts/diagnose-auth-database.js
 */
import { neon } from "@neondatabase/serverless";

function diagnostic(error) {
  const rawMessage = typeof error?.message === "string" ? error.message : "Unknown database error";
  return {
    name: error?.name || "Error",
    message: rawMessage
      .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted database URL]")
      .replace(/(password\s*=\s*)[^\s;,&]+/gi, "$1[redacted]"),
    code: error?.code,
    detail: error?.detail,
    hint: error?.hint,
    schema: error?.schema,
    table: error?.table,
  };
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exitCode = 1;
} else {
  const sql = neon(process.env.DATABASE_URL);
  try {
    const [identity] = await sql.query("SELECT current_database() AS database, current_schema() AS schema");
    const columns = await sql.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'admin_users'
      ORDER BY ordinal_position
    `);
    const migrationTables = await sql.query(`
      SELECT table_schema, table_name
      FROM information_schema.tables
      WHERE table_name = '__drizzle_migrations'
      ORDER BY table_schema
    `);
    const adminRows = await sql.query(`
      SELECT login_id, role, active, password_change_required
      FROM public.admin_users
      WHERE login_id = $1
      LIMIT $2
    `, [process.env.ADMIN_LOGIN_ID || "admin@gmail.com", 1]);

    console.log(JSON.stringify({
      database: identity.database,
      schema: identity.schema,
      adminUsersColumns: columns,
      drizzleMigrationTables: migrationTables,
      adminAccount: adminRows.length === 1 ? adminRows[0] : null,
    }, null, 2));
  } catch (error) {
    console.error(JSON.stringify({ databaseDiagnostic: diagnostic(error) }, null, 2));
    process.exitCode = 1;
  }
}

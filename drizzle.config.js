import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./backend/server/db/schema.js",
  out: "./backend/db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL || "postgresql://not-configured" },
  strict: true,
});

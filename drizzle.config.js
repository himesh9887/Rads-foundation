import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./server/db/schema.js",
  out: "./drizzle/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL || "postgresql://not-configured" },
  strict: true,
});

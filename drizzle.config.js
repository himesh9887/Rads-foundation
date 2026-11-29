import { defineConfig } from "drizzle-kit";
import fs from "node:fs";

if (fs.existsSync(".env")) process.loadEnvFile(".env");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required in the root .env before running Drizzle commands.");

export default defineConfig({
  schema: "./backend/server/db/schema.js",
  out: "./backend/db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL },
  strict: true,
});

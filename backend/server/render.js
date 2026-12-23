/**
 * Node.js HTTP server adapter for deploying RADS Foundation on Render (or any Node host).
 * Bridges Node HTTP requests/responses to the Web-standard Worker handler in backend/worker/index.js
 * and serves static assets from frontend/dist with SPA fallback.
 */

import http from "node:http";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import worker from "../worker/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, "../../frontend/dist");
const RECEIPTS_DIR = path.join(os.tmpdir(), "rads-receipts");
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function getMimeType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";
}

function createAssetsBinding(distDir) {
  return {
    async fetch(request) {
      const url = new URL(request.url);
      let reqPath = decodeURIComponent(url.pathname);
      if (reqPath === "/") reqPath = "/index.html";

      const candidate = path.resolve(distDir, `.${reqPath}`);
      if (!candidate.startsWith(distDir)) {
        return new Response("Forbidden", { status: 403 });
      }

      const tryReadFile = async (filePath) => {
        try {
          const stat = await fs.stat(filePath);
          if (!stat.isFile()) return null;
          const bytes = await fs.readFile(filePath);
          const isHashedAsset = filePath.includes(`${path.sep}assets${path.sep}`);
          return new Response(bytes, {
            status: 200,
            headers: {
              "Content-Type": getMimeType(filePath),
              "Cache-Control": isHashedAsset ? "public, max-age=31536000, immutable" : "no-cache",
            },
          });
        } catch {
          return null;
        }
      };

      const direct = await tryReadFile(candidate);
      if (direct) return direct;

      // SPA fallback for client routes (e.g. /admin/login, /contact)
      const fallback = await tryReadFile(path.join(distDir, "index.html"));
      if (fallback) return fallback;

      return new Response(
        JSON.stringify({
          error: "NOT_FOUND",
          message: "Static assets are not available. Build the frontend before starting the server.",
        }),
        { status: 404, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    },
  };
}

function createReceiptsBinding(baseDir) {
  const resolveKey = (key) => {
    const safe = String(key || "").replace(/^\/+/, "");
    const target = path.resolve(baseDir, safe);
    if (!target.startsWith(baseDir)) throw new Error("Invalid receipt key");
    return target;
  };

  return {
    async put(key, value) {
      const target = resolveKey(key);
      await fs.mkdir(path.dirname(target), { recursive: true });
      const data = value instanceof Uint8Array ? value : Buffer.from(value);
      await fs.writeFile(target, data);
    },
    async get(key) {
      try {
        const target = resolveKey(key);
        const bytes = await fs.readFile(target);
        return {
          body: bytes,
          async arrayBuffer() {
            return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
          },
        };
      } catch {
        return null;
      }
    },
  };
}

let mediaTablePromise = null;

function ensureMediaBlobsTable(sql) {
  if (!mediaTablePromise) {
    mediaTablePromise = sql`CREATE TABLE IF NOT EXISTS "media_blobs" ("key" text PRIMARY KEY NOT NULL, "content_type" text NOT NULL, "byte_length" integer NOT NULL, "data_base64" text NOT NULL, "created_at" timestamp with time zone DEFAULT now() NOT NULL)`.catch((err) => {
      mediaTablePromise = null;
      throw err;
    });
  }
  return mediaTablePromise;
}

function createDatabaseMediaBinding(databaseUrl) {
  if (!databaseUrl) return undefined;
  const sql = neon(databaseUrl);

  return {
    async put(key, value, options = {}) {
      await ensureMediaBlobsTable(sql);
      const buf = value instanceof ArrayBuffer ? Buffer.from(value) : Buffer.from(value);
      const contentType = options?.httpMetadata?.contentType || "application/octet-stream";
      const base64 = buf.toString("base64");
      await sql`
        INSERT INTO "media_blobs" ("key", "content_type", "byte_length", "data_base64")
        VALUES (${key}, ${contentType}, ${buf.byteLength}, ${base64})
        ON CONFLICT ("key") DO UPDATE SET
          "content_type" = EXCLUDED."content_type",
          "byte_length" = EXCLUDED."byte_length",
          "data_base64" = EXCLUDED."data_base64"
      `;
    },
    async head(key) {
      await ensureMediaBlobsTable(sql);
      const rows = await sql`SELECT "content_type", "byte_length" FROM "media_blobs" WHERE "key" = ${key} LIMIT 1`;
      const row = rows[0];
      if (!row) return null;
      return {
        size: Number(row.byte_length),
        writeHttpMetadata(headers) {
          headers.set("Content-Type", row.content_type);
        },
      };
    },
    async get(key, options = {}) {
      await ensureMediaBlobsTable(sql);
      const rows = await sql`SELECT "content_type", "byte_length", "data_base64" FROM "media_blobs" WHERE "key" = ${key} LIMIT 1`;
      const row = rows[0];
      if (!row) return null;
      const full = Buffer.from(row.data_base64, "base64");
      const slice = options?.range
        ? full.subarray(
            Number(options.range.offset || 0),
            Number(options.range.offset || 0) + Number(options.range.length ?? full.byteLength)
          )
        : full;
      return {
        size: slice.byteLength,
        body: slice,
        writeHttpMetadata(headers) {
          headers.set("Content-Type", row.content_type);
        },
      };
    },
    async delete(key) {
      await ensureMediaBlobsTable(sql);
      await sql`DELETE FROM "media_blobs" WHERE "key" = ${key}`;
    },
  };
}

function buildWorkerEnv() {
  return {
    ...process.env,
    ENVIRONMENT: process.env.ENVIRONMENT || "production",
    LOCAL_ADMIN_BYPASS: "false",
    MAX_IMAGE_SIZE_MB: process.env.MAX_IMAGE_SIZE_MB || "10",
    MAX_VIDEO_SIZE_MB: process.env.MAX_VIDEO_SIZE_MB || "25",
    ASSETS: createAssetsBinding(DIST_DIR),
    RECEIPTS: createReceiptsBinding(RECEIPTS_DIR),
    LOCAL_MEDIA: createDatabaseMediaBinding(process.env.DATABASE_URL),
  };
}

async function readNodeBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

const workerEnv = buildWorkerEnv();

const server = http.createServer(async (req, res) => {
  try {
    const proto = String(req.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || `127.0.0.1:${PORT}`);
    const url = new URL(req.url || "/", `${proto}://${host}`);

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else {
        headers.set(key, value);
      }
    }

    const method = (req.method || "GET").toUpperCase();
    const hasBody = method !== "GET" && method !== "HEAD";
    const body = hasBody ? await readNodeBody(req) : undefined;

    const webRequest = new Request(url.toString(), { method, headers, body });
    const webResponse = await worker.fetch(webRequest, workerEnv);

    const setCookies =
      typeof webResponse.headers.getSetCookie === "function" ? webResponse.headers.getSetCookie() : [];

    webResponse.headers.forEach((value, key) => {
      if (key.toLowerCase() === "set-cookie") return;
      res.setHeader(key, value);
    });
    if (setCookies.length > 0) {
      res.setHeader("Set-Cookie", setCookies);
    }

    res.statusCode = webResponse.status;
    if (!webResponse.body || method === "HEAD") {
      res.end();
      return;
    }

    const buffer = Buffer.from(await webResponse.arrayBuffer());
    res.end(buffer);
  } catch (error) {
    console.error("[render-server] Request error:", error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: "INTERNAL_ERROR", message: "An unexpected server error occurred." }));
    } else {
      res.end();
    }
  }
});

async function ensureReceiptsSchema() {
  if (!process.env.DATABASE_URL) return;
  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS "receipt_sequences" ("receipt_year" integer PRIMARY KEY NOT NULL, "current_value" integer DEFAULT 0 NOT NULL, "updated_at" timestamp with time zone DEFAULT now() NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS "payment_receipts" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "receipt_number" varchar(40) NOT NULL, "donation_id" uuid NOT NULL REFERENCES "donations"("id"), "payment_id" varchar(160) NOT NULL, "order_id" varchar(160), "donor_id" uuid REFERENCES "donors"("id"), "amount_paise" integer NOT NULL, "currency" varchar(3) DEFAULT 'INR' NOT NULL, "payment_method" varchar(60) NOT NULL, "payment_status" varchar(40) NOT NULL, "purpose" varchar(240), "document_type" varchar(30) DEFAULT 'donation_receipt' NOT NULL, "pdf_key" text, "download_token" varchar(100) NOT NULL, "refunded_paise" integer DEFAULT 0 NOT NULL, "created_at" timestamp with time zone DEFAULT now() NOT NULL, "updated_at" timestamp with time zone DEFAULT now() NOT NULL)`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "payment_receipts_number_unique" ON "payment_receipts" USING btree ("receipt_number")`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "payment_receipts_payment_unique" ON "payment_receipts" USING btree ("payment_id")`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "payment_receipts_download_token_unique" ON "payment_receipts" USING btree ("download_token")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_receipts_donation_idx" ON "payment_receipts" USING btree ("donation_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_receipts_created_idx" ON "payment_receipts" USING btree ("created_at")`;
    await sql`CREATE TABLE IF NOT EXISTS "payment_webhook_events" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "provider" varchar(40) NOT NULL, "event_id" varchar(160) NOT NULL, "event_type" varchar(120) NOT NULL, "payment_id" varchar(160), "processing_status" varchar(30) DEFAULT 'received' NOT NULL, "processed_at" timestamp with time zone, "created_at" timestamp with time zone DEFAULT now() NOT NULL)`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "payment_webhook_events_provider_event_unique" ON "payment_webhook_events" USING btree ("provider", "event_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "payment_webhook_events_payment_idx" ON "payment_webhook_events" USING btree ("payment_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "notification_logs" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "receipt_id" uuid NOT NULL REFERENCES "payment_receipts"("id") ON DELETE cascade, "channel" varchar(20) NOT NULL, "recipient" varchar(254) NOT NULL, "delivery_status" varchar(30) NOT NULL, "provider_message_id" varchar(160), "error_message" text, "retry_count" integer DEFAULT 0 NOT NULL, "sent_at" timestamp with time zone, "created_at" timestamp with time zone DEFAULT now() NOT NULL)`;
    await sql`CREATE INDEX IF NOT EXISTS "notification_logs_receipt_idx" ON "notification_logs" USING btree ("receipt_id")`;
    await sql`CREATE TABLE IF NOT EXISTS "id_card_sequences" ("card_year" integer PRIMARY KEY NOT NULL, "current_value" integer DEFAULT 0 NOT NULL, "updated_at" timestamp with time zone DEFAULT now() NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS "id_cards" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "card_number" varchar(40) NOT NULL, "full_name" varchar(160) NOT NULL, "phone" varchar(30) NOT NULL, "address" text NOT NULL, "designation" varchar(120) DEFAULT 'Member' NOT NULL, "blood_group" varchar(16), "media_id" uuid REFERENCES "media_assets"("id") ON DELETE set null, "photo_url" text, "issue_date" varchar(20) NOT NULL, "valid_until" varchar(20), "status" "publication_status" DEFAULT 'draft' NOT NULL, "created_by" uuid REFERENCES "admin_users"("id") ON DELETE set null, "created_at" timestamp with time zone DEFAULT now() NOT NULL, "updated_at" timestamp with time zone DEFAULT now() NOT NULL)`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "id_cards_card_number_unique" ON "id_cards" USING btree ("card_number")`;
    await sql`CREATE INDEX IF NOT EXISTS "id_cards_status_created_idx" ON "id_cards" USING btree ("status", "created_at")`;
    await sql`ALTER TABLE "id_cards" ADD COLUMN IF NOT EXISTS "member_type" varchar(40) DEFAULT 'Volunteer' NOT NULL`;
    await sql`ALTER TABLE "id_cards" ADD COLUMN IF NOT EXISTS "experience_years" varchar(40)`;
    await sql`ALTER TABLE "id_cards" ADD COLUMN IF NOT EXISTS "work_details" text`;
    await sql`ALTER TABLE "id_cards" ADD COLUMN IF NOT EXISTS "joining_date" varchar(20)`;
    await sql`CREATE TABLE IF NOT EXISTS "appointment_sequences" ("seq_year" integer PRIMARY KEY NOT NULL, "current_value" integer DEFAULT 0 NOT NULL, "updated_at" timestamp with time zone DEFAULT now() NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS "appointments" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "reference_number" varchar(40) NOT NULL, "request_type" varchar(24) DEFAULT 'appointment' NOT NULL, "purpose" varchar(120) DEFAULT 'General Meeting' NOT NULL, "full_name" varchar(160) NOT NULL, "phone" varchar(30) NOT NULL, "email" varchar(254), "address" text, "preferred_date" varchar(20), "preferred_time" varchar(40), "subject" varchar(200) NOT NULL, "message" text NOT NULL, "status" varchar(24) DEFAULT 'pending' NOT NULL, "admin_notes" text, "created_at" timestamp with time zone DEFAULT now() NOT NULL, "updated_at" timestamp with time zone DEFAULT now() NOT NULL)`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS "appointments_reference_number_unique" ON "appointments" USING btree ("reference_number")`;
    await sql`CREATE INDEX IF NOT EXISTS "appointments_status_created_idx" ON "appointments" USING btree ("status", "created_at")`;
    await sql`ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "purpose" varchar(200)`;
    await sql`ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "location" varchar(200)`;
    await sql`ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "raised_paise" integer DEFAULT 0 NOT NULL`;
    await sql`ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "cover_image_url" text`;
    await sql`CREATE TABLE IF NOT EXISTS "expenses" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL, "title" varchar(200) NOT NULL, "category" varchar(100) DEFAULT 'General' NOT NULL, "amount_paise" integer NOT NULL, "expense_date" varchar(20) NOT NULL, "paid_to" varchar(160), "payment_mode" varchar(40) DEFAULT 'cash' NOT NULL, "bill_number" varchar(80), "description" text, "receipt_url" text, "status" "publication_status" DEFAULT 'published' NOT NULL, "created_by" uuid REFERENCES "admin_users"("id") ON DELETE set null, "created_at" timestamp with time zone DEFAULT now() NOT NULL, "updated_at" timestamp with time zone DEFAULT now() NOT NULL)`;
    await sql`CREATE INDEX IF NOT EXISTS "expenses_status_date_idx" ON "expenses" USING btree ("status", "expense_date")`;
    await sql`CREATE INDEX IF NOT EXISTS "expenses_category_idx" ON "expenses" USING btree ("category")`;
  } catch (error) {
    console.warn("[render-server] Receipt schema check skipped:", error?.message || error);
  }
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`RADS Foundation server listening on http://0.0.0.0:${PORT}`);
  void ensureReceiptsSchema();
});

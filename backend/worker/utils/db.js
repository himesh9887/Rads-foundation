/**
 * Neon + Drizzle ORM client for Cloudflare Workers.
 * Uses @neondatabase/serverless with HTTP transport (compatible with Workers).
 */

import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../../server/db/schema.js";
import { getEnv } from "./env.js";

// Cache per request (Workers are single-threaded per request; no long-lived state across requests)
const clients = new WeakMap();

export function db(env) {
  if (clients.has(env)) return clients.get(env);
  const { databaseUrl, neonHttpProxyUrl, localNeonProxyEnabled } = getEnv(env);
  // Direct HTTPS is the supported Neon HTTP-driver path in Workers and is
  // reliable for both local Wrangler and production. A loopback bridge may be
  // used only as an explicit last resort for a proven local DNS restriction.
  if (localNeonProxyEnabled && neonHttpProxyUrl) neonConfig.fetchEndpoint = neonHttpProxyUrl;
  const client = drizzle({ client: neon(databaseUrl), schema });
  clients.set(env, client);
  return client;
}

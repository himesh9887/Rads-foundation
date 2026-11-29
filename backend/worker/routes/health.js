/**
 * Liveness health endpoint: GET /api/health
 *
 * This must remain independent of external services. A database probe turns
 * an otherwise healthy Worker into a long-running request when Neon or a
 * local development bridge is unavailable.
 */

import { json } from "../utils/response.js";

export function handleHealth() {
  return json(200, {
    status: "ok",
    timestamp: new Date().toISOString(),
    database: { status: "not_checked" },
  });
}

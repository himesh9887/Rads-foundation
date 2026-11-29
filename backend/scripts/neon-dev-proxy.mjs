/**
 * Loopback-only Neon HTTP bridge for local Wrangler development.
 *
 * It exists solely for networks whose system DNS refuses Neon hostnames.
 * The Worker still sends the standard Neon HTTP request and keeps the
 * connection string in its existing secret binding. This bridge never logs
 * request headers, bodies, connection strings, passwords, or hashes.
 */
import http from "node:http";
import https from "node:https";
import dns from "node:dns/promises";

const host = "127.0.0.1";
const port = Number(process.env.NEON_DEV_PROXY_PORT || 3031);
const resolver = new dns.Resolver();
resolver.setServers(["1.1.1.1", "1.0.0.1"]);

function invalid(response, status = 400) {
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify({ error: "LOCAL_NEON_PROXY_REQUEST_REJECTED" }));
}

const server = http.createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/sql") return invalid(response, 404);

  const connectionString = request.headers["neon-connection-string"];
  if (typeof connectionString !== "string") return invalid(response);

  let databaseHost;
  try {
    databaseHost = new URL(connectionString).hostname;
  } catch {
    return invalid(response);
  }

  // `Neon-Connection-String` identifies the Postgres compute host.  Neon HTTP
  // queries, however, are served by the matching `api.` host (the same
  // translation @neondatabase/serverless applies for its default endpoint).
  // Retain the original connection string header so Neon can authenticate the
  // request; only the TLS/HTTP destination changes here.
  const apiHost = databaseHost.replace(/^[^.]+\./, "api.");
  if (apiHost === databaseHost) return invalid(response);

  try {
    const addresses = await resolver.resolve4(apiHost);
    const headers = { ...request.headers, host: apiHost };
    const upstream = https.request({
      hostname: apiHost,
      servername: apiHost,
      port: 443,
      path: "/sql",
      method: "POST",
      headers,
      lookup: (_hostname, options, callback) => {
        // Modern Node enables `all: true` for connection attempts.  Its
        // callback contract then requires address objects rather than a
        // single address string; returning the latter causes
        // ERR_INVALID_IP_ADDRESS before TLS can start.
        if (options?.all) {
          callback(null, addresses.map((address) => ({ address, family: 4 })));
          return;
        }
        callback(null, addresses[0], 4);
      },
    }, (upstreamResponse) => {
      response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers);
      upstreamResponse.pipe(response);
    });
    upstream.on("error", () => invalid(response, 502));
    request.pipe(upstream);
  } catch {
    invalid(response, 502);
  }
});

server.listen(port, host, () => {
  console.log(`Local Neon development proxy listening on http://${host}:${port}/sql`);
});

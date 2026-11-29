/**
 * Security and CORS headers for the Cloudflare Worker.
 */

export function securityHeaders(headers) {
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-XSS-Protection", "1; mode=block");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
}

export function corsHeaders(request, headers, env) {
  const origin = request.headers.get("Origin");
  const appUrl = env?.APP_URL || "";

  // Allow same origin and the configured app URL
  const allowed = [appUrl].filter(Boolean);

  if (origin && (allowed.includes(origin) || !appUrl)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token");
    headers.set("Vary", "Origin");
  }
}

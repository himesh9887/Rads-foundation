/**
 * Response helpers for the Cloudflare Worker (Web API style).
 */

export function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

export function methodNotAllowed(allowed) {
  return json(405, { error: "METHOD_NOT_ALLOWED" }, { Allow: allowed.join(", ") });
}

export function badRequest(message, code = "VALIDATION_ERROR") {
  return json(400, { error: code, message });
}

export function notFound(message = "Record not found.") {
  return json(404, { error: "NOT_FOUND", message });
}

export function unauthorized(message = "Authentication is required.") {
  return json(401, { error: "UNAUTHENTICATED", message });
}

export function forbidden(message = "Access denied.") {
  return json(403, { error: "FORBIDDEN", message });
}

export function internalError(message = "An unexpected server error occurred.") {
  return json(500, { error: "INTERNAL_ERROR", message });
}

function isDatabaseError(error) {
  return [error, error?.cause, error?.sourceError, error?.cause?.sourceError]
    .some((candidate) => candidate?.name === "NeonDbError" || /^Failed query:/i.test(candidate?.message || ""));
}

function redactDatabaseDiagnostic(value) {
  if (typeof value !== "string") return undefined;
  return value
    // Drizzle's wrapper contains the full SQL and every bound value.  Those
    // are not useful in a local log and can include a password hash or token.
    .replace(/^Failed query:[\s\S]*$/i, "Failed query: [redacted SQL and parameters]")
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted database URL]")
    .replace(/(password(?:_hash)?\s*[=:]\s*)[^\s;,&]+/gi, "$1[redacted]")
    .replace(/(token(?:_hash)?\s*[=:]\s*)[^\s;,&]+/gi, "$1[redacted]");
}

/**
 * Log only structured database diagnostics. In particular, avoid logging a
 * driver stack because it can contain SQL text or bound values.
 */
export function logServerError(context, error) {
  // Keep the diagnostic that PostgreSQL/Neon provides, but never emit a stack,
  // SQL text, bound values, or a connection URL.  The latter can contain
  // credentials when a driver formats an error message.
  const candidates = [error, error?.cause, error?.sourceError, error?.cause?.sourceError];
  // Prefer the actual PostgreSQL/Neon cause over Drizzle's "Failed query"
  // wrapper, so local diagnostics retain the server code/message/detail/hint.
  const databaseError = candidates.find((candidate) => candidate?.code || candidate?.detail || candidate?.hint)
    || candidates.find((candidate) => candidate?.name === "NeonDbError")
    || candidates.find((candidate) => candidate?.name === "TypeError")
    || error;
  const message = redactDatabaseDiagnostic(databaseError?.message) || "Database query failed";
  const details = {
    name: databaseError?.name || error?.name || "Error",
    message,
    code: databaseError?.code || undefined,
    detail: redactDatabaseDiagnostic(databaseError?.detail),
    hint: redactDatabaseDiagnostic(databaseError?.hint),
    schema: databaseError?.schema || undefined,
    table: databaseError?.table || undefined,
    category: databaseError?.name === "NeonDbError" || databaseError?.name === "TypeError" ? "connection" : databaseError?.code ? "postgresql" : "application",
  };
  console.error(context, JSON.stringify(details));
}

/**
 * Wraps a handler with consistent error handling.
 * The handler receives (request, env) and must return a Response.
 */
export function withErrors(handler) {
  return async (request, env, ...args) => {
    try {
      return await handler(request, env, ...args);
    } catch (error) {
      const databaseError = isDatabaseError(error);
      const status = error.statusCode || (databaseError ? 503 : 500);
      if (status >= 500) logServerError("API error", error);
      // Configuration problems are actionable and contain no secret values.
      // Do not collapse them into the generic 500 message shown to admins.
      const safeConfigurationError = ["CONFIGURATION_REQUIRED", "MEDIA_CONFIGURATION_REQUIRED", "PAYMENT_CONFIGURATION_REQUIRED"].includes(error.code);
      return json(status, {
        error: error.code || (databaseError ? "DATABASE_UNAVAILABLE" : "INTERNAL_ERROR"),
        message: status < 500 || safeConfigurationError
          ? error.message
          : databaseError
            ? "The admin service cannot reach its database. Please try again shortly."
            : "An unexpected server error occurred.",
      });
    }
  };
}

export function throwError(message, statusCode = 400, code = "VALIDATION_ERROR") {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  throw error;
}

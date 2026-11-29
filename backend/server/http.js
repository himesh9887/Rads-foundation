export function json(response, status, body, headers = {}) {
  response.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  Object.entries(headers).forEach(([key, value]) => response.setHeader(key, value));
  response.end(JSON.stringify(body));
}

export function methodNotAllowed(response, methods) { return json(response, 405, { error: "METHOD_NOT_ALLOWED" }, { Allow: methods.join(", ") }); }
export function noStore(response) { response.setHeader("Cache-Control", "no-store"); }

function isDatabaseError(error) {
  return [error, error?.cause, error?.sourceError, error?.cause?.sourceError]
    .some((candidate) => candidate?.name === "NeonDbError" || /^Failed query:/i.test(candidate?.message || ""));
}

export function withErrors(handler) {
  return async (request, response) => {
    try { await handler(request, response); }
    catch (error) {
      const databaseError = isDatabaseError(error);
      const status = error.statusCode || (databaseError ? 503 : 500);
      if (status >= 500) {
        // Do not log a driver stack: it can contain SQL text and bound values.
        // Keep PostgreSQL diagnostics needed to repair schema/configuration issues.
        const candidates = [error, error?.cause, error?.sourceError, error?.cause?.sourceError];
        const databaseError = candidates.find((candidate) => candidate?.code || candidate?.detail || candidate?.hint)
          || candidates.find((candidate) => candidate?.name === "NeonDbError")
          || candidates.find((candidate) => candidate?.name === "TypeError")
          || error;
        const rawMessage = typeof databaseError?.message === "string" ? databaseError.message : "Database query failed";
        const message = rawMessage
          .replace(/^Failed query:[\s\S]*$/i, "Database query failed")
          .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted database URL]")
          .replace(/(password\s*=\s*)[^\s;,&]+/gi, "$1[redacted]");
        console.error("API request failed", JSON.stringify({
          name: databaseError?.name || error?.name || "Error",
          message,
          code: databaseError?.code,
          detail: databaseError?.detail,
          hint: databaseError?.hint,
          schema: databaseError?.schema,
          table: databaseError?.table,
          category: databaseError?.name === "NeonDbError" || databaseError?.name === "TypeError" ? "connection" : databaseError?.code ? "postgresql" : "application",
        }));
      }
      json(response, status, {
        error: error.code || (databaseError ? "DATABASE_UNAVAILABLE" : "INTERNAL_ERROR"),
        message: status < 500 ? error.message : databaseError ? "The admin service cannot reach its database. Please try again shortly." : "An unexpected server error occurred.",
      });
    }
  };
}

export async function bodyJson(request) {
  if (request.body && typeof request.body === "object") return request.body;
  if (typeof request.body === "string") return JSON.parse(request.body || "{}");
  return {};
}

export function badRequest(message) { const error = new Error(message); error.statusCode = 400; error.code = "VALIDATION_ERROR"; return error; }

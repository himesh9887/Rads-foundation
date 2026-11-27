export function json(response, status, body, headers = {}) {
  response.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  Object.entries(headers).forEach(([key, value]) => response.setHeader(key, value));
  response.end(JSON.stringify(body));
}

export function methodNotAllowed(response, methods) { return json(response, 405, { error: "METHOD_NOT_ALLOWED" }, { Allow: methods.join(", ") }); }
export function noStore(response) { response.setHeader("Cache-Control", "no-store"); }

export function withErrors(handler) {
  return async (request, response) => {
    try { await handler(request, response); }
    catch (error) {
      const status = error.statusCode || 500;
      if (status >= 500) console.error("API request failed", error);
      json(response, status, { error: error.code || "INTERNAL_ERROR", message: status < 500 ? error.message : "An unexpected server error occurred." });
    }
  };
}

export async function bodyJson(request) {
  if (request.body && typeof request.body === "object") return request.body;
  if (typeof request.body === "string") return JSON.parse(request.body || "{}");
  return {};
}

export function badRequest(message) { const error = new Error(message); error.statusCode = 400; error.code = "VALIDATION_ERROR"; return error; }

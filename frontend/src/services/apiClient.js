const baseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "";

export function apiUrl(path) {
  return `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function apiRequest(path, options = {}) {
  const response = await fetch(apiUrl(path), { credentials: "include", ...options });
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(payload.message || "The request could not be completed."); error.status = response.status; throw error; }
  return payload;
}

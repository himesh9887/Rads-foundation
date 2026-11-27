let csrfToken = null;

async function request(path, options = {}) {
  const response = await fetch(path, { credentials: "include", headers: { "Content-Type": "application/json", ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}), ...options.headers }, ...options });
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(payload.message || "The request could not be completed."); error.status = response.status; throw error; }
  if (payload?.csrfToken) csrfToken = payload.csrfToken;
  return payload;
}

export const adminApi = {
  login: (loginId, password) => request("/api/auth/login", { method: "POST", body: JSON.stringify({ loginId, password }) }),
  me: () => request("/api/auth/me"),
  logout: () => request("/api/auth/logout", { method: "POST", body: "{}" }),
  list: (resource, params = {}) => request(`/api/admin/${resource}?${new URLSearchParams(params)}`),
  create: (resource, data) => request(`/api/admin/${resource}`, { method: "POST", body: JSON.stringify(data) }),
  update: (resource, id, data) => request(`/api/admin/${resource}/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  remove: (resource, id) => request(`/api/admin/${resource}/${id}`, { method: "DELETE" }),
};

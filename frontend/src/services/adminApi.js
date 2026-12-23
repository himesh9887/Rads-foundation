import { apiRequest } from "./apiClient";

let csrfToken = null;

async function request(path, options = {}) {
  const payload = await apiRequest(path, { headers: { "Content-Type": "application/json", ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}), ...options.headers }, ...options });
  if (payload?.csrfToken) csrfToken = payload.csrfToken;
  return payload;
}

export const adminApi = {
  clearCsrf: () => { csrfToken = null; },
  login: (loginId, password) => request("/api/auth/login", { method: "POST", body: JSON.stringify({ loginId, password }) }),
  me: () => request("/api/auth/me"),
  logout: () => request("/api/auth/logout", { method: "POST", body: "{}" }),
  changePassword: (currentPassword, newPassword) => request("/api/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) }),
  list: (resource, params = {}) => request(`/api/admin/${resource}?${new URLSearchParams(params)}`),
  create: (resource, data) => request(`/api/admin/${resource}`, { method: "POST", body: JSON.stringify(data) }),
  update: (resource, id, data) => request(`/api/admin/${resource}/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  remove: (resource, id) => request(`/api/admin/${resource}/${id}`, { method: "DELETE" }),
  upload: (resource, formData) =>
    apiRequest(`/api/admin/${resource}`, {
      method: "POST",
      headers: csrfToken ? { "X-CSRF-Token": csrfToken } : {},
      body: formData,
    }),
};

export const TOKEN_KEY = "carelink_token";
export const USER_KEY = "carelink_user";

const BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const details = Array.isArray(data?.details) ? data.details : [];
    const detailText = details
      .map((detail) => detail.message)
      .filter(Boolean)
      .join("; ");
    const message = data?.error || `Request failed (${res.status})`;

    const error = new Error(detailText ? `${message}: ${detailText}` : message);
    error.status = res.status;
    error.details = details;
    throw error;
  }

  return data;
}

export const register = (data) =>
  apiFetch("/auth/register", { method: "POST", body: JSON.stringify(data) });

export const login = (data) =>
  apiFetch("/auth/login", { method: "POST", body: JSON.stringify(data) });

export const getMe = () => apiFetch("/auth/me");

export const listParents = () => apiFetch("/parents");

export const getParent = (parentId) => apiFetch(`/parents/${parentId}`);

export const getAdherence = (parentId, days = 7) =>
  apiFetch(`/parents/${parentId}/adherence?days=${days}`);

export const createInvite = (parentId, data = {}) =>
  apiFetch(`/parents/${parentId}/invites`, {
    method: "POST",
    body: JSON.stringify(data),
  });

export const previewInvite = (token) => apiFetch(`/invites/${token}`);

export const acceptInvite = (token) =>
  apiFetch(`/invites/${token}/accept`, { method: "POST" });

export const createParent = (data) =>
  apiFetch("/parents", { method: "POST", body: JSON.stringify(data) });

export const removeHelper = (parentId, helperId) =>
  apiFetch(`/parents/${parentId}/helpers/${helperId}`, { method: "DELETE" });

export const updateParent = (parentId, data) =>
  apiFetch(`/parents/${parentId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });

export const assignHelper = (parentId, email) =>
  apiFetch(`/parents/${parentId}/helpers`, {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const getDashboard = (parentId) =>
  apiFetch(`/parents/${parentId}/dashboard`);

export const createTask = (parentId, data) =>
  apiFetch(`/parents/${parentId}/tasks`, {
    method: "POST",
    body: JSON.stringify(data),
  });

export const completeTask = (parentId, taskId, note) =>
  apiFetch(`/parents/${parentId}/tasks/${taskId}/complete`, {
    method: "PATCH",
    body: JSON.stringify({ note }),
  });

export const updateTask = (parentId, taskId, data) =>
  apiFetch(`/parents/${parentId}/tasks/${taskId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });

export const deleteTask = (parentId, taskId) =>
  apiFetch(`/parents/${parentId}/tasks/${taskId}`, { method: "DELETE" });

export const snoozeTask = (parentId, taskId, data = {}) =>
  apiFetch(`/parents/${parentId}/tasks/${taskId}/snooze`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });

export const listNotes = (parentId, options = {}) => {
  const params = new URLSearchParams();
  if (options.limit != null) params.set("limit", String(options.limit));
  if (options.page != null) params.set("page", String(options.page));
  if (options.before) params.set("before", options.before);
  const query = params.toString();
  return apiFetch(`/parents/${parentId}/notes${query ? `?${query}` : ""}`);
};

export const createNote = (parentId, body) =>
  apiFetch(`/parents/${parentId}/notes`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });

export const updateNote = (parentId, noteId, body) =>
  apiFetch(`/parents/${parentId}/notes/${noteId}`, {
    method: "PATCH",
    body: JSON.stringify({ body }),
  });

export const deleteNote = (parentId, noteId) =>
  apiFetch(`/parents/${parentId}/notes/${noteId}`, { method: "DELETE" });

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

export const createParent = (data) =>
  apiFetch("/parents", { method: "POST", body: JSON.stringify(data) });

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

export const listNotes = (parentId) =>
  apiFetch(`/parents/${parentId}/notes`);

export const createNote = (parentId, body) =>
  apiFetch(`/parents/${parentId}/notes`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });

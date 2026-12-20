export const TOKEN_KEY = "carelink_token";
export const USER_KEY = "carelink_user";

const BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

const NO_REFRESH_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/verify-email",
  "/auth/resend-verification",
]);

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function buildError(res, data) {
  const details = Array.isArray(data?.details) ? data.details : [];
  const detailText = details
    .map((detail) => detail.message)
    .filter(Boolean)
    .join("; ");
  const message = data?.error || `Request failed (${res.status})`;

  const error = new Error(detailText ? `${message}: ${detailText}` : message);
  error.status = res.status;
  error.details = details;
  return error;
}

async function refreshSession() {
  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  const data = await readJson(res);

  if (!res.ok) {
    throw buildError(res, data);
  }

  return data;
}

export async function apiFetch(path, options = {}, retryOnUnauthorized = true) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await readJson(res);

  if (!res.ok) {
    const error = buildError(res, data);
    const route = path.split("?")[0];

    if (
      res.status === 401 &&
      retryOnUnauthorized &&
      !NO_REFRESH_PATHS.has(route)
    ) {
      try {
        await refreshSession();
        return apiFetch(path, options, false);
      } catch {
        // Keep the original 401 error if refreshing is not possible.
        if (typeof window !== "undefined") {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          const currentPathname = window.location.pathname;
          const publicPaths = new Set([
            "/",
            "/login",
            "/forgot-password",
            "/reset-password",
            "/verify-email",
          ]);
          if (!publicPaths.has(currentPathname)) {
            const currentUrl = `${currentPathname}${window.location.search}`;
            window.location.assign(
              `/login?redirect=${encodeURIComponent(currentUrl)}`
            );
          }
        }
      }
    }

    throw error;
  }

  return data;
}

export const register = (data) =>
  apiFetch("/auth/register", { method: "POST", body: JSON.stringify(data) });

export const login = (data) =>
  apiFetch("/auth/login", { method: "POST", body: JSON.stringify(data) });

export const logout = () => apiFetch("/auth/logout", { method: "POST" });

export const getMe = () => apiFetch("/auth/me");

export const forgotPassword = (email) =>
  apiFetch("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const resetPassword = (token, password) =>
  apiFetch("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });

export const verifyEmail = (token) =>
  apiFetch("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });

export const resendVerification = (email) =>
  apiFetch("/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify(email ? { email } : {}),
  });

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

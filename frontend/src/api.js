// One place for the API address, login tokens and error handling.
// Change the address with VITE_API_URL in frontend/.env (see .env.example).
const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export const getToken = () => localStorage.getItem("access_token");

export function saveSession({ access, refresh, role }) {
  if (access) localStorage.setItem("access_token", access);
  if (refresh) localStorage.setItem("refresh_token", refresh);
  if (role) localStorage.setItem("user_role", role);
}

export function clearSession() {
  ["access_token", "refresh_token", "user_role", "refresh"].forEach((key) =>
    localStorage.removeItem(key)
  );
}

function logout() {
  clearSession();
  window.location.href = "/";
}

// If several requests fail at once, refresh the token only one time.
let refreshing = null;

function refreshAccessToken() {
  if (!refreshing) {
    refreshing = (async () => {
      const refresh = localStorage.getItem("refresh_token");
      if (!refresh) throw new Error("No refresh token");

      const res = await fetch(`${API_URL}/accounts/token/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });
      if (!res.ok) throw new Error("Refresh failed");

      const data = await res.json();
      saveSession({ access: data.access, refresh: data.refresh });
      return data.access;
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function request(path, { method = "GET", body, auth = true } = {}) {
  const isForm = body instanceof FormData;

  const send = (token) =>
    fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });

  let res;
  try {
    res = await send(getToken());
  } catch {
    throw new ApiError("Cannot reach the server. Is the backend running?", 0);
  }

  // Access token expired: get a new one and try again once.
  if (res.status === 401 && auth) {
    try {
      res = await send(await refreshAccessToken());
    } catch {
      logout();
      throw new ApiError("Session expired. Please log in again.", 401);
    }
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new ApiError(
      data?.error || data?.detail || `Request failed (${res.status})`,
      res.status,
      data
    );
  }
  return data;
}

export const api = {
  get: (path, options) => request(path, options),
  post: (path, body, options) => request(path, { method: "POST", body, ...options }),
  put: (path, body, options) => request(path, { method: "PUT", body, ...options }),
  patch: (path, body, options) => request(path, { method: "PATCH", body, ...options }),
  del: (path, options) => request(path, { method: "DELETE", ...options }),
};

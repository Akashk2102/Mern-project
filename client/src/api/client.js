const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
export const API_BASE_URL = (configuredApiUrl || "/api").replace(/\/+$/, "");

export function getHealthUrl(apiBaseUrl = API_BASE_URL) {
  try {
    const apiUrl = new URL(apiBaseUrl);
    if (apiUrl.protocol === "http:" || apiUrl.protocol === "https:") {
      return `${apiUrl.origin}/health`;
    }
  } catch {
    return "/health";
  }

  return "/health";
}

export class ApiError extends Error {
  constructor({ code, message, details, status }) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.details = details ?? null;
    this.status = status;
  }
}

export async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError({
      code: "NETWORK_ERROR",
      message: "Unable to reach the incident service. Check your connection and retry.",
      status: 0,
    });
  }

  if (response.status === 204) {
    return null;
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const backendError = payload?.error;
    throw new ApiError({
      code: backendError?.code || "REQUEST_FAILED",
      message: backendError?.message || `Request failed with status ${response.status}`,
      details: backendError?.details ?? null,
      status: response.status,
    });
  }

  return payload;
}

export async function checkHealth() {
  let response;
  try {
    response = await fetch(getHealthUrl());
  } catch {
    throw new ApiError({
      code: "NETWORK_ERROR",
      message: "The backend cannot be reached.",
      status: 0,
    });
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError({
      code: "DATABASE_UNAVAILABLE",
      message:
        payload?.status === "degraded"
          ? "The API is running, but its database is disconnected."
          : "The incident service is unavailable.",
      details: payload,
      status: response.status,
    });
  }

  return payload;
}

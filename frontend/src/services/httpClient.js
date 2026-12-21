const DEFAULT_HEADERS = {
  "Content-Type": "application/json",
};

const getEnvironmentValue = (key) => {
  if (
    typeof import.meta !== "undefined" &&
    import.meta.env &&
    key in import.meta.env
  ) {
    return import.meta.env[key];
  }

  if (typeof process !== "undefined" && process.env && key in process.env) {
    return process.env[key];
  }

  return undefined;
};

const resolveDevelopmentApiBase = () => {
  const mode = getEnvironmentValue("MODE") || getEnvironmentValue("NODE_ENV");
  if (mode !== "development") {
    return "";
  }

  if (typeof window === "undefined") {
    return "";
  }

  // CRA dev server runs on 3000; backend API runs on 4000.
  if (window.location.port === "3000") {
    return "http://localhost:4000";
  }

  return "";
};

// Resolves API paths against optional VITE_API_URL / REACT_APP_API_URL for env-based endpoints.
const buildUrl = (path) => {
  if (!path) {
    return "";
  }

  const baseUrl =
    getEnvironmentValue("VITE_API_URL") ||
    getEnvironmentValue("REACT_APP_API_URL") ||
    resolveDevelopmentApiBase();
  if (!baseUrl) {
    return path;
  }

  return new URL(path, baseUrl).toString();
};

// Shared fetch wrapper with JSON defaults and consistent error handling.
export const request = async (path, options = {}) => {
  let response;
  try {
    const token =
      typeof window !== "undefined"
        ? window.localStorage.getItem("colab-auth-token")
        : null;
    response = await fetch(buildUrl(path), {
      ...options,
      headers: {
        ...DEFAULT_HEADERS,
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch (error) {
    throw new Error(
      "Unable to reach API. Start backend with 'pnpm backend:start' from workspace root.",
    );
  }

  if (!response.ok) {
    const message = await response.text();
    let parsedMessage = message;
    try {
      parsedMessage = JSON.parse(message)?.message || message;
    } catch {
      // Preserve non-JSON API responses as their original text.
    }
    throw new Error(parsedMessage || `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    const rawBody = await response.text();
    const preview = rawBody.slice(0, 120).replace(/\s+/g, " ").trim();
    throw new Error(
      `Expected JSON response but received '${contentType || "unknown"}'. Body preview: ${preview || "<empty>"}`,
    );
  }

  return response.json();
};

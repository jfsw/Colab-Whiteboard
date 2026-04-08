const DEFAULT_HEADERS = {
  "Content-Type": "application/json",
};

// Resolves API paths against optional REACT_APP_API_URL for environment-based endpoints.
const buildUrl = (path) => {
  if (!path) {
    return "";
  }

  const baseUrl = process.env.REACT_APP_API_URL || "";
  if (!baseUrl) {
    return path;
  }

  return new URL(path, baseUrl).toString();
};

// Shared fetch wrapper with JSON defaults and consistent error handling.
export const request = async (path, options = {}) => {
  const response = await fetch(buildUrl(path), {
    ...options,
    headers: {
      ...DEFAULT_HEADERS,
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
};

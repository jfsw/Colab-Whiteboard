import { request } from "./httpClient";

const AUTH_TOKEN_KEY = "colab-auth-token";

export const getAuthToken = () => window.localStorage.getItem(AUTH_TOKEN_KEY);

export const setAuthToken = (token) => {
  window.localStorage.setItem(AUTH_TOKEN_KEY, token);
};

export const clearAuthToken = () => {
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
};

const authenticatedRequest = (path, options = {}) => {
  const token = getAuthToken();
  return request(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
};

export const authService = {
  register: async (payload) => {
    const response = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setAuthToken(response.data.token);
    return response.data.user;
  },

  login: async (payload) => {
    const response = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setAuthToken(response.data.token);
    return response.data.user;
  },

  getCurrentUser: async () => {
    const response = await authenticatedRequest("/api/auth/me");
    return response.data.user;
  },

  updateProfile: async (payload) => {
    const response = await authenticatedRequest("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return response.data.user;
  },

  deleteAccount: async () => {
    await authenticatedRequest("/api/auth/me", { method: "DELETE" });
    clearAuthToken();
  },

  changePassword: async (payload) =>
    authenticatedRequest("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logout: async () => {
    try {
      await authenticatedRequest("/api/auth/logout", { method: "POST" });
    } finally {
      clearAuthToken();
    }
  },

  requestPasswordReset: async (email) =>
    request("/api/auth/password-reset", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  signInWithProvider: async (provider) =>
    request(`/api/auth/social/${encodeURIComponent(provider)}`, {
      method: "POST",
    }),
};

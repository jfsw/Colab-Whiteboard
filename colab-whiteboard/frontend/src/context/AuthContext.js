import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  authService,
  clearAuthToken,
  getAuthToken,
} from "../services/authService";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(getAuthToken()));

  useEffect(() => {
    if (!getAuthToken()) {
      return;
    }

    authService
      .getCurrentUser()
      .then(setUser)
      .catch(() => {
        clearAuthToken();
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      login: async (payload) => {
        const nextUser = await authService.login(payload);
        setUser(nextUser);
        return nextUser;
      },
      register: async (payload) => {
        const nextUser = await authService.register(payload);
        setUser(nextUser);
        return nextUser;
      },
      logout: async () => {
        await authService.logout();
        setUser(null);
      },
      updateProfile: async (payload) => {
        const nextUser = await authService.updateProfile(payload);
        setUser(nextUser);
        return nextUser;
      },
      deleteAccount: async () => {
        await authService.deleteAccount();
        setUser(null);
      },
      changePassword: (payload) => authService.changePassword(payload),
    }),
    [isLoading, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
};

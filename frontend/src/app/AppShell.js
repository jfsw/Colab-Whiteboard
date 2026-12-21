import React from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import Navbar from "../components/Navbar";
import { Home, Boards, Whiteboard, Auth, Account, Share } from "../pages";
import { AuthProvider, useAuth } from "../context/AuthContext";
import "../styles/AppShell.css";

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <div className="route-loading">Loading session...</div>;
  }

  return isAuthenticated ? children : <Navigate to="/auth?mode=login" replace />;
};

// global layout that wraps all pages and centralizes route mapping
const AnimatedRoutes = () => {
  const location = useLocation();

  return (
    <div
      key={`${location.pathname}${location.search}`}
      className="route-transition"
    >
      <Routes location={location}>
        <Route path="/" element={<Home />} />
        <Route
          path="/boards"
          element={
            <ProtectedRoute>
              <Boards />
            </ProtectedRoute>
          }
        />
        <Route
          path="/board"
          element={
            <ProtectedRoute>
              <Whiteboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <Account />
            </ProtectedRoute>
          }
        />
        <Route path="/auth" element={<Auth />} />
        <Route
          path="/share/:token"
          element={
            <ProtectedRoute>
              <Share />
            </ProtectedRoute>
          }
        />
        <Route
          path="/login"
          element={<Navigate to="/auth?mode=login" replace />}
        />
      </Routes>
    </div>
  );
};

const AppShell = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Navbar />
        <AnimatedRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
};

export default AppShell;

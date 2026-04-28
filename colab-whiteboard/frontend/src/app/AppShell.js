import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Home, Boards, Whiteboard, Auth } from "../pages";

// global layout that wraps all pages and centralizes route mapping
const AppShell = () => {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/boards" element={<Boards />} />
        <Route path="/board" element={<Whiteboard />} />
        <Route path="/auth" element={<Auth />} />
        <Route
          path="/login"
          element={<Navigate to="/auth?mode=login" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
};

export default AppShell;

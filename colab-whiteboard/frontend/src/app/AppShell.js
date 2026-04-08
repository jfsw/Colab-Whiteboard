import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "../components/Navbar";
import Home from "../pages/Home";
import Boards from "../pages/Boards";
import Whiteboard from "../pages/Whiteboard";
import Login from "../pages/Login";
import Register from "../pages/Register";

// AppShell defines global layout that wraps all pages and centralizes route mapping.
const AppShell = () => {
  return (
    <BrowserRouter>
      <Navbar />
      {/* Route-level page rendering for the SPA. */}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/boards" element={<Boards />} />
        <Route path="/board" element={<Whiteboard />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Routes>
    </BrowserRouter>
  );
};

export default AppShell;

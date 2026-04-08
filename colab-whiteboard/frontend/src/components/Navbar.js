import React from "react";
import { NavLink } from "react-router-dom";
import "../styles/shared.css";
import "../styles/Navbar.css";

// Persistent top navigation shown on every route.
const Navbar = () => {
  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <NavLink to="/" className="logo">
          Logo
        </NavLink>
      </div>

      <ul className="navbar-menu">
        <li>
          {/* NavLink adds active state class automatically for the current route. */}
          <NavLink
            to="/board"
            className={({ isActive }) =>
              isActive ? "nav-link active" : "nav-link"
            }
          >
            Whiteboard
          </NavLink>
        </li>
        <li>
          <NavLink
            to="/boards"
            className={({ isActive }) =>
              isActive ? "nav-link active" : "nav-link"
            }
          >
            Boards
          </NavLink>
        </li>
        <li>
          <NavLink
            to="/login"
            className={({ isActive }) =>
              isActive ? "nav-link active" : "nav-link"
            }
          >
            Login
          </NavLink>
        </li>
        <li>
          <NavLink
            to="/register"
            className={({ isActive }) =>
              isActive ? "nav-link active" : "nav-link"
            }
          >
            Register
          </NavLink>
        </li>
      </ul>
    </nav>
  );
};

export default Navbar;

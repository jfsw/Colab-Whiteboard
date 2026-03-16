import React from 'react';
import { Link } from 'react-router-dom';
import '../styles/shared.css';
import '../styles/Navbar.css';

const Navbar = () => {
  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Link to="/" className="logo">Logo</Link>
      </div>
      
      <ul className="navbar-menu">
        <li>
          <Link to="/boards">Boards</Link>
        </li>
        <li>
          <Link to="/board">Whiteboard</Link>
        </li>
        <li>
          <Link to="/login">Login</Link>
        </li>
        <li>
          <Link to="/register">Register</Link>
        </li>
      </ul>
    </nav>
  );
};

export default Navbar;
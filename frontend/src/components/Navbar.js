import React, { useCallback, useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import {
  BOARD_SESSION_CHANGE_EVENT,
  getHasBoardsFlag,
  getLastOpenedBoardId,
} from "../services/boardSessionService";
import { useAuth } from "../context/AuthContext";
import "../styles/shared.css";
import "../styles/Navbar.css";

// Persistent top navigation shown on every route.
const Navbar = () => {
  const { user, isAuthenticated } = useAuth();
  const [isWhiteboardEnabled, setIsWhiteboardEnabled] = useState(false);
  const [whiteboardTarget, setWhiteboardTarget] = useState("/board");

  const syncFromSession = useCallback(() => {
    const hasBoards = getHasBoardsFlag();
    const lastOpenedBoardId = getLastOpenedBoardId();

    setIsWhiteboardEnabled(hasBoards);
    setWhiteboardTarget(
      lastOpenedBoardId
        ? `/board?boardId=${encodeURIComponent(lastOpenedBoardId)}`
        : "/board",
    );
  }, []);

  useEffect(() => {
    syncFromSession();
  }, [syncFromSession]);

  useEffect(() => {
    window.addEventListener(BOARD_SESSION_CHANGE_EVENT, syncFromSession);

    return () => {
      window.removeEventListener(BOARD_SESSION_CHANGE_EVENT, syncFromSession);
    };
  }, [syncFromSession]);

  const handleWhiteboardClick = useCallback(
    (event) => {
      if (isWhiteboardEnabled) {
        return;
      }

      event.preventDefault();
    },
    [isWhiteboardEnabled],
  );

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <NavLink to="/" className="nav-link">
          Logo
        </NavLink>
      </div>

      <ul className="navbar-menu">
        <li>
          {/* NavLink adds active state class automatically for the current route. */}
          <NavLink
            to={whiteboardTarget}
            onClick={handleWhiteboardClick}
            className={({ isActive }) =>
              [
                "nav-link",
                isActive ? "active" : "",
                !isWhiteboardEnabled ? "disabled" : "",
              ]
                .filter(Boolean)
                .join(" ")
            }
            aria-disabled={!isWhiteboardEnabled}
            title={
              isWhiteboardEnabled
                ? "Open whiteboard"
                : "Create a board first to enable whiteboard"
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
          {isAuthenticated ? (
            <NavLink
              to="/account"
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
              title={user?.email || "My account"}
            >
              My account
            </NavLink>
          ) : (
            <NavLink
              to="/auth?mode=login"
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
            >
              Login
            </NavLink>
          )}
        </li>
      </ul>
    </nav>
  );
};

export default Navbar;

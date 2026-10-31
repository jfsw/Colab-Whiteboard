import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../styles/Account.css";

const Account = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setLogoutError("");

    try {
      await logout();
      navigate("/auth?mode=login", { replace: true });
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Unable to log out",
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <main className="account-page">
      <section className="account-card" aria-labelledby="account-title">
        <div className="account-card-header">
          <span className="account-eyebrow">Account</span>
          <h1 id="account-title">My account</h1>
          <p>Manage your Colab Whiteboard profile and session.</p>
        </div>

        <dl className="account-details">
          <div className="account-detail">
            <dt>Name</dt>
            <dd>{user?.name || "Not provided"}</dd>
          </div>
          <div className="account-detail">
            <dt>Email</dt>
            <dd>{user?.email || "Not provided"}</dd>
          </div>
        </dl>

        {logoutError ? (
          <div className="account-error" role="alert">
            {logoutError}
          </div>
        ) : null}

        <div className="account-actions">
          <button
            type="button"
            className="account-button account-button--secondary"
            onClick={() => navigate("/boards")}
          >
            View boards
          </button>
          <button
            type="button"
            className="account-button account-button--danger"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? "Logging out..." : "Log out"}
          </button>
        </div>
      </section>
    </main>
  );
};

export default Account;

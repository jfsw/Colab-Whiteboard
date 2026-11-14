import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { boardsService } from "../services/boardsService";
import "../styles/Account.css";

const Account = () => {
  const {
    user,
    logout,
    updateProfile,
    changePassword,
    deleteAccount,
  } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState("");
  const [name, setName] = useState(user?.name || "");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
  });
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [boardSummary, setBoardSummary] = useState(null);

  useEffect(() => {
    setName(user?.name || "");
  }, [user?.name]);

  useEffect(() => {
    boardsService
      .list()
      .then((response) => {
        const boards = response?.data || [];
        setBoardSummary({
          total: boards.length,
          owned: boards.filter((board) => board.ownerId === user?.id).length,
          shared: boards.filter((board) => board.ownerId !== user?.id).length,
        });
      })
      .catch(() => setBoardSummary(null));
  }, [user?.id]);

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileMessage("");
    setProfileError("");
    try {
      await updateProfile({ name });
      setProfileMessage("Profile updated.");
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Unable to update profile");
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordMessage("");
    setPasswordError("");
    try {
      await changePassword(passwords);
      setPasswords({ currentPassword: "", newPassword: "" });
      setPasswordMessage("Password changed.");
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : "Unable to change password");
    }
  };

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

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      "Delete your account and all boards you own? This action cannot be undone.",
    );
    if (!confirmed) {
      return;
    }

    setIsDeletingAccount(true);
    setDeleteAccountError("");

    try {
      await deleteAccount();
      navigate("/auth?mode=login", { replace: true });
    } catch (error) {
      setDeleteAccountError(
        error instanceof Error ? error.message : "Unable to delete account",
      );
    } finally {
      setIsDeletingAccount(false);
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

        {boardSummary ? (
          <div className="account-summary" aria-label="Board summary">
            <div><strong>{boardSummary.total}</strong><span>Total boards</span></div>
            <div><strong>{boardSummary.owned}</strong><span>Owned</span></div>
            <div><strong>{boardSummary.shared}</strong><span>Shared with you</span></div>
          </div>
        ) : null}

        <form className="account-form" onSubmit={handleProfileSubmit}>
          <h2>Profile</h2>
          <label>
            Display name
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <p className="account-help">Email changes are disabled until verification is available.</p>
          {profileMessage ? <div className="account-success">{profileMessage}</div> : null}
          {profileError ? <div className="account-error" role="alert">{profileError}</div> : null}
          <button className="account-button account-button--secondary" type="submit">Save profile</button>
        </form>

        <form className="account-form" onSubmit={handlePasswordSubmit}>
          <h2>Security</h2>
          <label>
            Current password
            <input type="password" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} />
          </label>
          <label>
            New password
            <input type="password" minLength={8} value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} />
          </label>
          {passwordMessage ? <div className="account-success">{passwordMessage}</div> : null}
          {passwordError ? <div className="account-error" role="alert">{passwordError}</div> : null}
          <button className="account-button account-button--secondary" type="submit">Change password</button>
        </form>

        {logoutError ? (
          <div className="account-error" role="alert">
            {logoutError}
          </div>
        ) : null}
        {deleteAccountError ? (
          <div className="account-error" role="alert">
            {deleteAccountError}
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
          <button
            type="button"
            className="account-button account-button--danger"
            onClick={handleDeleteAccount}
            disabled={isDeletingAccount}
          >
            {isDeletingAccount ? "Deleting account..." : "Delete account"}
          </button>
        </div>
      </section>
    </main>
  );
};

export default Account;

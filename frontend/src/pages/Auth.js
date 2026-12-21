import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { authService } from "../services/authService";
import "../styles/shared.css";
import "../styles/Auth.css";

const providerOptions = [
  { label: "Google", accent: "auth-provider--google" },
  { label: "GitHub", accent: "auth-provider--github" },
  { label: "Microsoft", accent: "auth-provider--microsoft" },
];

const authCopy = {
  login: {
    title: "Welcome back",
    description: "Use a fast sign-in option or log in with your email address.",
    submitLabel: "Log in",
  },
  register: {
    title: "Get started",
    description: "Choose a provider or create your account with a simple form.",
    submitLabel: "Create account",
  },
};

const getModeFromSearchParams = (searchParams) =>
  searchParams.get("mode") === "register" ? "register" : "login";

const transitionTimings = {
  hide: 160,
  move: 480,
  show: 140,
};

const Auth = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, login, register } = useAuth();
  const [mode, setMode] = useState(() => getModeFromSearchParams(searchParams));
  const [isContentVisible, setIsContentVisible] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const timeoutRef = useRef([]);
  const [formValues, setFormValues] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    rememberMe: false,
    terms: false,
  });
  const [formError, setFormError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const nextMode = getModeFromSearchParams(searchParams);
    if (!isTransitioning && nextMode !== mode) {
      setMode(nextMode);
    }
  }, [searchParams, mode, isTransitioning]);

  useEffect(() => {
    return () => {
      timeoutRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
    };
  }, []);

  const clearTimers = () => {
    timeoutRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
    timeoutRef.current = [];
  };

  const setAuthMode = (nextMode) => {
    if (nextMode === mode || isTransitioning) {
      return;
    }

    clearTimers();
    setIsTransitioning(true);
    setIsContentVisible(false);

    timeoutRef.current.push(
      window.setTimeout(() => {
        setMode(nextMode);
        setSearchParams({ mode: nextMode });
      }, transitionTimings.hide),
    );

    timeoutRef.current.push(
      window.setTimeout(() => {
        setIsContentVisible(true);
      }, transitionTimings.hide + transitionTimings.move),
    );

    timeoutRef.current.push(
      window.setTimeout(
        () => {
          setIsTransitioning(false);
        },
        transitionTimings.hide +
          transitionTimings.move +
          transitionTimings.show,
      ),
    );
  };

  const isRegister = mode === "register";
  const copy = isRegister ? authCopy.register : authCopy.login;

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/boards", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleInputChange = (event) => {
    const { name, type, value, checked } = event.target;
    setFormValues((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setFormMessage("");

    if (
      isRegister &&
      formValues.password !== formValues.confirmPassword
    ) {
      setFormError("Passwords do not match.");
      return;
    }

    if (isRegister && !formValues.terms) {
      setFormError("Please agree to the terms and privacy policy.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRegister) {
        await register({
          name: formValues.fullName,
          email: formValues.email,
          password: formValues.password,
        });
      } else {
        await login({
          email: formValues.email,
          password: formValues.password,
        });
      }
      navigate("/boards", { replace: true });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setFormError("");
    setFormMessage("");
    if (!formValues.email.trim()) {
      setFormError("Enter your email address first.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authService.requestPasswordReset(formValues.email);
      setFormMessage(response.data.message);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to request password reset",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProviderSignIn = async (provider) => {
    setFormError("");
    setFormMessage("");
    setIsSubmitting(true);
    try {
      await authService.signInWithProvider(provider);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Social sign-in failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section
        className={`auth-shell ${isRegister ? "auth-shell--register" : "auth-shell--login"}`}
      >
        <aside
          className={`auth-panel auth-panel--options ${isRegister ? "is-register" : "is-login"}`}
        >
          <div
            className={`auth-options-content ${isContentVisible ? "is-visible" : "is-hidden"}`}
          >
            <div className="auth-panel-copy">
              <h1>{copy.title}</h1>
              <p>{copy.description}</p>
            </div>

            <div
              className="auth-provider-stack"
              aria-label="Social sign in options"
            >
              {providerOptions.map((provider) => (
                <button
                  key={provider.label}
                  type="button"
                  className={`auth-provider ${provider.accent}`}
                  onClick={() => handleProviderSignIn(provider.label.toLowerCase())}
                  disabled={isSubmitting}
                >
                  Continue with {provider.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div
          className="auth-switcher"
          role="tablist"
          aria-label="Authentication mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isRegister}
            className={`auth-switcher__button ${!isRegister ? "active" : ""}`}
            onClick={() => setAuthMode("login")}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            className={`auth-switcher__button ${isRegister ? "active" : ""}`}
            onClick={() => setAuthMode("register")}
          >
            Register
          </button>
        </div>

        <section
          className={`auth-panel auth-panel--form ${isContentVisible ? "is-visible" : "is-hidden"}`}
        >
          <div className="auth-form-body">
            <form
              className="auth-form"
              onSubmit={handleSubmit}
            >
              {isRegister && (
                <label className="auth-field">
                  <span>Full name</span>
                  <input
                    type="text"
                    name="fullName"
                    placeholder="Alex Johnson"
                    value={formValues.fullName}
                    onChange={handleInputChange}
                    required
                  />
                </label>
              )}

              <label className="auth-field">
                <span>Email</span>
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  value={formValues.email}
                  onChange={handleInputChange}
                  required
                />
              </label>

              <label className="auth-field">
                <span>Password</span>
                <input
                  type="password"
                  name="password"
                  placeholder="password"
                  value={formValues.password}
                  onChange={handleInputChange}
                  minLength={8}
                  required
                />
              </label>

              {isRegister && (
                <label className="auth-field">
                  <span>Confirm password</span>
                  <input
                    type="password"
                    name="confirmPassword"
                    placeholder="password"
                    value={formValues.confirmPassword}
                    onChange={handleInputChange}
                    minLength={8}
                    required
                  />
                </label>
              )}

              {!isRegister && (
                <div className="auth-form-row">
                  <label className="auth-checkbox">
                    <input
                      type="checkbox"
                      name="rememberMe"
                      checked={formValues.rememberMe}
                      onChange={handleInputChange}
                    />
                    <span>Remember me</span>
                    </label>

                    <button
                      type="button"
                      className="auth-inline-note auth-inline-button"
                      onClick={handlePasswordReset}
                      disabled={isSubmitting}
                    >
                      Forgot password?
                    </button>
                </div>
              )}

              {isRegister && (
                <label className="auth-checkbox auth-checkbox--standalone">
                  <input
                    type="checkbox"
                    name="terms"
                    checked={formValues.terms}
                    onChange={handleInputChange}
                  />
                  <span>I agree to the terms and privacy policy</span>
                </label>
              )}

              {formError ? (
                <div className="auth-form-message auth-form-message--error" role="alert">
                  {formError}
                </div>
              ) : null}
              {formMessage ? (
                <div className="auth-form-message" role="status">
                  {formMessage}
                </div>
              ) : null}
              <button type="submit" className="auth-submit" disabled={isSubmitting}>
                {isSubmitting ? "Please wait..." : copy.submitLabel}
              </button>
            </form>
          </div>
        </section>
      </section>
    </main>
  );
};

export default Auth;

import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
  const [mode, setMode] = useState(() => getModeFromSearchParams(searchParams));
  const [isContentVisible, setIsContentVisible] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const timeoutRef = useRef([]);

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
              onSubmit={(event) => event.preventDefault()}
            >
              {isRegister && (
                <label className="auth-field">
                  <span>Full name</span>
                  <input
                    type="text"
                    name="fullName"
                    placeholder="Alex Johnson"
                  />
                </label>
              )}

              <label className="auth-field">
                <span>Email</span>
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                />
              </label>

              <label className="auth-field">
                <span>Password</span>
                <input type="password" name="password" placeholder="password" />
              </label>

              {isRegister && (
                <label className="auth-field">
                  <span>Confirm password</span>
                  <input
                    type="password"
                    name="confirmPassword"
                    placeholder="password"
                  />
                </label>
              )}

              {!isRegister && (
                <div className="auth-form-row">
                  <label className="auth-checkbox">
                    <input type="checkbox" name="rememberMe" />
                    <span>Remember me</span>
                  </label>

                  <span className="auth-inline-note">Forgot password?</span>
                </div>
              )}

              {isRegister && (
                <label className="auth-checkbox auth-checkbox--standalone">
                  <input type="checkbox" name="terms" />
                  <span>I agree to the terms and privacy policy</span>
                </label>
              )}

              <button type="submit" className="auth-submit">
                {copy.submitLabel}
              </button>
            </form>
          </div>
        </section>
      </section>
    </main>
  );
};

export default Auth;

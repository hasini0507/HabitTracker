import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Sparkles,
  Sun,
  Moon,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";

export default function Login() {
  const { login } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setErr("");
    setLoading(true);

    try {
      await login(
        email.trim().toLowerCase(),
        password
      );

      navigate("/dashboard", { replace: true });
    } catch (error) {
      setErr(
        error.response?.data?.message ||
          error.message ||
          "Unable to log in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">

      {/* Theme toggle */}
      <button
        type="button"
        onClick={toggle}
        className="fixed top-4 right-4 p-2.5 rounded-xl glass"
        aria-label="Toggle theme"
      >
        {theme === "dark" ? (
          <Sun size={16} />
        ) : (
          <Moon size={16} />
        )}
      </button>

      <div className="w-full max-w-md">

        {/* Application logo */}
        <Link
          to="/"
          className="flex items-center justify-center gap-2 mb-6"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-lg shadow-brand-500/30">
            <Sparkles size={18} />
          </div>

          <span className="font-semibold text-lg">
            AI Habit Tracker
          </span>
        </Link>

        <div className="card p-7">

          <h1 className="text-2xl font-semibold">
            Welcome back
          </h1>

          <p className="text-sm text-muted mt-2">
            Log in to continue building better habits.
          </p>

          <form
            onSubmit={submit}
            className="mt-6 space-y-4"
          >

            {/* Email */}
            <div>
              <label
                className="label"
                htmlFor="email"
              >
                Email address
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />

                <input
                  id="email"
                  type="email"
                  className="input pl-10"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) =>
                    setEmail(e.target.value)
                  }
                  autoComplete="email"
                  required
                  autoFocus
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1">

                <label
                  className="label"
                  htmlFor="password"
                >
                  Password
                </label>

                {/* Forgot password navigation */}
                <Link
                  to="/forgot-password"
                  className="text-sm text-brand-600 dark:text-brand-300 hover:underline"
                >
                  Forgot password?
                </Link>

              </div>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />

                <input
                  id="password"
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  className="input pl-10 pr-12"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) =>
                    setPassword(e.target.value)
                  }
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword((prev) => !prev)
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            {/* Error message */}
            {err && (
              <div
                role="alert"
                className="text-sm text-rose-500 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2"
              >
                {err}
              </div>
            )}

            {/* Login button */}
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2
                    size={18}
                    className="animate-spin"
                  />
                  Logging in...
                </>
              ) : (
                <>
                  Log in
                  <ArrowRight size={18} />
                </>
              )}
            </button>

          </form>

          {/* Registration */}
          <p className="text-sm text-muted text-center mt-6">
            Don't have an account?{" "}
            <Link
              to="/register"
              className="text-brand-600 dark:text-brand-300 font-medium hover:underline"
            >
              Create an account
            </Link>
          </p>

        </div>

        <div className="text-center mt-5">
          <Link
            to="/"
            className="text-sm text-muted hover:underline"
          >
            Back to home
          </Link>
        </div>

      </div>
    </div>
  );
}
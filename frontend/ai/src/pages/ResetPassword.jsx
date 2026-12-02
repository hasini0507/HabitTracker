
import { useState } from "react";
import {
  Link,
  useSearchParams,
} from "react-router-dom";
import {
  Sparkles,
  Sun,
  Moon,
  LockKeyhole,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext.jsx";
import api from "../api/axios.js";

export default function ResetPassword() {
  const { theme, toggle } = useTheme();
  const [searchParams] = useSearchParams();

  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [err, setErr] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");

    if (!token) {
      setErr("Invalid password reset link.");
      return;
    }

    if (password.length < 8) {
      setErr(
        "Password must be at least 8 characters."
      );
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setErr("Password is too long.");
      return;
    }

    if (password !== confirmPassword) {
      setErr("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await api.post("/auth/reset-password", {
        token,
        password,
      });

      setSuccess(true);
      setPassword("");
      setConfirmPassword("");

      localStorage.removeItem("token");
      localStorage.removeItem("user");
    } catch (error) {
      setErr(
        error.response?.data?.message ||
          "Unable to reset password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <button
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
          {success ? (
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <CheckCircle2 size={32} />
              </div>

              <h1 className="text-2xl font-semibold">
                Password updated!
              </h1>

              <p className="text-sm text-muted mt-3">
                Your password has been reset
                successfully. You can now log in
                with your new password.
              </p>

              <a
                href="/login"
                className="btn-primary w-full py-3 mt-6 flex items-center justify-center"
              >
                Continue to login
              </a>
            </div>
          ) : !token ? (
            <div className="text-center">
              <AlertCircle
                size={48}
                className="text-rose-500 mx-auto mb-4"
              />

              <h1 className="text-2xl font-semibold">
                Invalid reset link
              </h1>

              <p className="text-sm text-muted mt-3">
                This password reset link is incomplete.
                Please request a new link.
              </p>

              <Link
                to="/forgot-password"
                className="btn-primary w-full py-3 mt-6 flex items-center justify-center"
              >
                Request new link
              </Link>
            </div>
          ) : (
            <>
              <div className="w-12 h-12 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center mb-4">
                <LockKeyhole size={24} />
              </div>

              <h1 className="text-2xl font-semibold">
                Reset your password
              </h1>

              <p className="text-sm text-muted mt-2">
                Create a new password for your account.
              </p>

              <form
                onSubmit={submit}
                className="mt-6 space-y-4"
              >
                <div>
                  <label
                    className="label"
                    htmlFor="new-password"
                  >
                    New password
                  </label>

                  <div className="relative">
                    <input
                      id="new-password"
                      className="input pr-12"
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      value={password}
                      onChange={(e) =>
                        setPassword(e.target.value)
                      }
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      autoFocus
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword(!showPassword)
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

                <div>
                  <label
                    className="label"
                    htmlFor="confirm-password"
                  >
                    Confirm password
                  </label>

                  <input
                    id="confirm-password"
                    className="input"
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    value={confirmPassword}
                    onChange={(e) =>
                      setConfirmPassword(e.target.value)
                    }
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    required
                  />
                </div>

                {err && (
                  <div
                    role="alert"
                    className="text-sm text-rose-500 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2"
                  >
                    {err}
                  </div>
                )}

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
                      Resetting password...
                    </>
                  ) : (
                    "Reset password"
                  )}
                </button>
              </form>

              <div className="text-center mt-5 text-sm">
                <Link
                  to="/forgot-password"
                  className="text-brand-600 dark:text-brand-300"
                >
                  Request a new reset link
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

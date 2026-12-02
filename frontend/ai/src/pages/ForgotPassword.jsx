
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  Sun,
  Moon,
  Mail,
  ArrowLeft,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext.jsx";
import api from "../api/axios.js";

export default function ForgotPassword() {
  const { theme, toggle } = useTheme();

  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);

    try {
      await api.post("/auth/forgot-password", {
        email: email.trim().toLowerCase(),
      });

      setSuccess(true);
    } catch (error) {
      setErr(
        error.response?.data?.message ||
          "Unable to send reset link. Please try again."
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
                Check your email
              </h1>

              <p className="text-sm text-muted mt-3">
                If an account exists with that email,
                you will receive a password reset link.
              </p>

              <p className="text-sm text-muted mt-3">
                The reset link expires in 15 minutes.
                Remember to check your spam folder.
              </p>

              <Link
                to="/login"
                className="btn-primary w-full py-3 mt-6 flex items-center justify-center"
              >
                Back to login
              </Link>

              <button
                type="button"
                onClick={() => setSuccess(false)}
                className="text-sm text-brand-600 dark:text-brand-300 mt-4"
              >
                Try another email
              </button>
            </div>
          ) : (
            <>
              <div className="w-12 h-12 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center mb-4">
                <Mail size={24} />
              </div>

              <h1 className="text-2xl font-semibold">
                Forgot password?
              </h1>

              <p className="text-sm text-muted mt-2">
                Enter your registered email address
                to receive a password reset link.
              </p>

              <form
                onSubmit={submit}
                className="mt-6 space-y-4"
              >
                <div>
                  <label className="label" htmlFor="email">
                    Email address
                  </label>

                  <input
                    id="email"
                    className="input"
                    type="email"
                    value={email}
                    onChange={(e) =>
                      setEmail(e.target.value)
                    }
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    autoFocus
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
                  className="btn-primary w-full py-3 flex items-center justify-center gap-2"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2
                        size={18}
                        className="animate-spin"
                      />
                      Sending reset link...
                    </>
                  ) : (
                    "Send reset link"
                  )}
                </button>
              </form>

              <Link
                to="/login"
                className="flex items-center justify-center gap-2 text-sm text-brand-600 dark:text-brand-300 mt-6"
              >
                <ArrowLeft size={16} />
                Back to login
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

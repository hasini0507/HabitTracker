
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import Modal from "./Modal.jsx";
import api from "../api/axios.js";

export default function DeleteAccount() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] =
    useState("");
  const [confirmation, setConfirmation] =
    useState("");
  const [showPassword, setShowPassword] =
    useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const resetForm = () => {
    setCurrentPassword("");
    setConfirmation("");
    setShowPassword(false);
    setError("");
  };

  const openModal = () => {
    resetForm();
    setOpen(true);
  };

  const closeModal = () => {
    if (deleting) return;

    setOpen(false);
    resetForm();
  };

  const canDelete =
    currentPassword.length > 0 &&
    confirmation === "DELETE" &&
    !deleting;

  const handleDelete = async (event) => {
    event.preventDefault();

    if (deleting) return;

    setError("");

    if (!currentPassword) {
      setError("Enter your current password.");
      return;
    }

    if (confirmation !== "DELETE") {
      setError("Type DELETE to confirm.");
      return;
    }

    setDeleting(true);

    try {
      await api.delete("/auth/account", {
        data: {
          currentPassword,
          confirmation,
        },
      });

      // Clear sensitive form information
      resetForm();
      setOpen(false);

      // Clear authentication data
      logout();

      // Redirect to the landing page
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to delete your account. Please try again."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      {/* Danger Zone card */}
      <section className="card p-5 sm:p-7 border border-red-500/30">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center">
            <AlertTriangle size={21} />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-red-500">
              Danger Zone
            </h2>

            <p className="text-sm text-muted">
              Irreversible account actions
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-medium">
              Delete account
            </h3>

            <p className="text-sm text-muted mt-1">
              Permanently delete your account and
              all associated data. This action
              cannot be undone.
            </p>
          </div>

          <button
            type="button"
            onClick={openModal}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-red-500/40 text-red-500 hover:bg-red-500/10 font-medium text-sm transition"
          >
            <Trash2 size={16} />
            Delete Account
          </button>
        </div>
      </section>

      {/* Account deletion confirmation modal */}
      <Modal
        open={open}
        onClose={closeModal}
        title="Delete your account"
      >
        <form
          onSubmit={handleDelete}
          className="space-y-5"
        >
          {/* Warning message */}
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4">
            <div className="flex items-center gap-2 text-red-500 font-semibold mb-2">
              <AlertTriangle size={19} />
              This action is permanent
            </div>

            <p className="text-sm text-muted">
              Deleting your account will permanently
              remove the following information:
            </p>

            <ul className="list-disc pl-5 mt-3 space-y-1 text-sm text-muted">
              <li>Your profile and account</li>
              <li>All habits and progress history</li>
              <li>AI insights and reports</li>
              <li>Friends and friend requests</li>
              <li>
                Sent and received messages,
                including their copies in other
                participants' chat history
              </li>
            </ul>

            <p className="text-sm font-medium text-red-500 mt-3">
              Your account cannot be recovered
              after deletion.
            </p>
          </div>

          {/* Current password */}
          <div>
            <label
              className="label"
              htmlFor="delete-current-password"
            >
              Current password
            </label>

            <div className="relative">
              <input
                id="delete-current-password"
                type={
                  showPassword ? "text" : "password"
                }
                className="input pr-12"
                placeholder="Enter your current password"
                autoComplete="current-password"
                value={currentPassword}
                disabled={deleting}
                required
                onChange={(event) => {
                  setCurrentPassword(
                    event.target.value
                  );
                  setError("");
                }}
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                disabled={deleting}
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-red-500 transition"
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>
          </div>

          {/* Explicit confirmation */}
          <div>
            <label
              className="label"
              htmlFor="delete-confirmation"
            >
              Type DELETE to confirm
            </label>

            <input
              id="delete-confirmation"
              type="text"
              className="input"
              placeholder="DELETE"
              value={confirmation}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              disabled={deleting}
              required
              onChange={(event) => {
                setConfirmation(event.target.value);
                setError("");
              }}
            />

            <p className="text-xs text-muted mt-2">
              Enter DELETE exactly as shown above.
            </p>
          </div>

          {/* API error feedback */}
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500"
            >
              {error}
            </div>
          )}

          {/* Modal actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              className="btn-secondary"
              disabled={deleting}
              onClick={closeModal}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!canDelete}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2.5 text-sm font-medium text-white transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {deleting ? (
                <>
                  <Loader2
                    size={17}
                    className="animate-spin"
                  />
                  Deleting account...
                </>
              ) : (
                <>
                  <Trash2 size={17} />
                  Permanently Delete
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

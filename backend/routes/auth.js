
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  login,
  me,
  register,
  updateProfile,
  changePassword,
} from "../controllers/authController.js";

import {
  forgotPassword,
  resetPassword,
} from "../controllers/passwordController.js";

import {
  deleteAccount,
} from "../controllers/accountController.js";

import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Password recovery rate limiter
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message:
      "Too many requests. Please try again later.",
  },
});

// Change password rate limiter
const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message:
      "Too many password change attempts. Please try again after 15 minutes.",
  },
});

// Account deletion rate limiter
const deleteAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message:
      "Too many account deletion attempts. Please try again after 15 minutes.",
  },
});

// ==============================
// PUBLIC AUTHENTICATION ROUTES
// ==============================

// Register a new user
router.post("/register", register);

// Login
router.post("/login", login);

// Request password reset
router.post(
  "/forgot-password",
  passwordResetLimiter,
  forgotPassword
);

// Reset password
router.post(
  "/reset-password",
  passwordResetLimiter,
  resetPassword
);

// ==============================
// PROTECTED ACCOUNT ROUTES
// ==============================

// Get authenticated user
router.get(
  "/me",
  requireAuth,
  me
);

// Update profile
router.put(
  "/profile",
  requireAuth,
  updateProfile
);

// Change password
router.post(
  "/change-password",
  requireAuth,
  changePasswordLimiter,
  changePassword
);

// Permanently delete account
router.delete(
  "/account",
  requireAuth,
  deleteAccountLimiter,
  deleteAccount
);

export default router;

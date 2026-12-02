
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import sendEmail from "../utils/sendEmail.js";

// ==========================================
// FORGOT PASSWORD
// ==========================================

export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body || {};

    if (
      typeof email !== "string" ||
      !email.trim()
    ) {
      return res.status(400).json({
        message: "Email is required.",
      });
    }

    const genericMessage =
      "If an account exists with that email, a password reset link will be sent.";

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.json({
        message: genericMessage,
      });
    }

    // Generate a secure reset token
    const resetToken = crypto
      .randomBytes(32)
      .toString("hex");

    // Store only the hashed token
    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.resetPasswordToken = hashedToken;

    user.resetPasswordExpires = new Date(
      Date.now() + 15 * 60 * 1000
    );

    await user.save();

    const frontendUrl = (
      process.env.PASSWORD_RESET_URL ||
      "http://localhost:5173"
    ).replace(/\/+$/, "");

    const resetUrl =
      `${frontendUrl}/reset-password?token=${resetToken}`;

    try {
      await sendEmail({
        to: user.email,

        subject:
          "Reset your AI Habit Tracker password",

        text:
          `Reset your password using this link: ${resetUrl}\n` +
          "This link expires in 15 minutes.",

        html: `
          <div style="font-family:Arial;max-width:500px;margin:auto;padding:24px;">

            <h2>AI Habit Tracker</h2>

            <h3>Password Reset Request</h3>

            <p>
              We received a request to reset your password.
            </p>

            <p>
              Click the button below to create a new password.
            </p>

            <a href="${resetUrl}"
              style="display:inline-block;background:#d97706;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;">
              Reset Password
            </a>

            <p>This link expires in 15 minutes.</p>

            <p>
              If you did not request this,
              you can ignore this email.
            </p>

          </div>
        `,
      });
    } catch (error) {
      // Remove the failed reset token
      await User.updateOne(
        {
          _id: user._id,
          resetPasswordToken: hashedToken,
        },
        {
          $unset: {
            resetPasswordToken: "",
            resetPasswordExpires: "",
          },
        }
      );

      console.error(
        "Password reset email failed:",
        error.code
      );
    }

    return res.json({
      message: genericMessage,
    });
  } catch (error) {
    return next(error);
  }
}

// ==========================================
// RESET PASSWORD
// ==========================================

export async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body || {};

    // Validate reset token
    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/.test(token)
    ) {
      return res.status(400).json({
        message: "Invalid reset token.",
      });
    }

    // Validate password
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        message:
          "Password must be at least 8 characters and no more than 72 bytes.",
      });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const hashedPassword = await bcrypt.hash(
      password,
      12
    );

    // Reset password, invalidate existing JWT
    // sessions and consume the reset token
    const user = await User.findOneAndUpdate(
      {
        resetPasswordToken: hashedToken,

        resetPasswordExpires: {
          $gt: new Date(),
        },
      },
      {
        $set: {
          password: hashedPassword,
        },

        $inc: {
          tokenVersion: 1,
        },

        $unset: {
          resetPasswordToken: "",
          resetPasswordExpires: "",
        },
      },
      {
        new: true,
      }
    );

    if (!user) {
      return res.status(400).json({
        message:
          "Reset link is invalid or has expired.",
      });
    }

    return res.json({
      message:
        "Password reset successfully. Please log in.",
      requiresLogin: true,
    });
  } catch (error) {
    return next(error);
  }
}

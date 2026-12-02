import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Generate JWT token
const tokenFor = (user) =>
  jwt.sign(
    {
      userId: user._id,
      tokenVersion: user.tokenVersion ?? 0,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "30d",
      algorithm: "HS256",
    }
  );

// Return authentication response
const authResponse = (res, user, status = 200) => {
  const safeUser = user.toJSON();

  delete safeUser.password;
  delete safeUser.resetPasswordToken;
  delete safeUser.resetPasswordExpires;
  delete safeUser.tokenVersion;

  return res.status(status).json({
    token: tokenFor(user),
    user: safeUser,
  });
};

// ==========================================
// REGISTER
// ==========================================

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Name, email and password are required.",
      });
    }

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (normalizedName.length > 80) {
      return res.status(400).json({
        message: "Name must not exceed 80 characters.",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters.",
      });
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        message: "Password must not exceed 72 bytes.",
      });
    }

    const existingUser = await User.exists({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        message: "An account with that email already exists.",
      });
    }

    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password,
      avatar: normalizedName.charAt(0).toUpperCase(),
    });

    return authResponse(res, user, 201);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "An account with those details already exists.",
      });
    }

    console.error("Registration error:", error.message);
    return next(error);
  }
}

// ==========================================
// LOGIN
// ==========================================

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    return authResponse(res, user);
  } catch (error) {
    console.error("Login error:", error.message);
    return next(error);
  }
}

// ==========================================
// GET CURRENT USER
// ==========================================

export const me = (req, res) => {
  if (!req.user) {
    return res.status(401).json({
      message: "Unauthorized. Please log in.",
    });
  }

  return res.json({
    user: req.user,
  });
};

// ==========================================
// UPDATE PROFILE
// ==========================================

export async function updateProfile(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Unauthorized. Please log in.",
      });
    }

    const {
      name,
      username,
      bio,
      avatarColor,
      timezone,
      morningMotivation,
    } = req.body || {};

    // Update full name
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          message: "Name cannot be empty.",
        });
      }

      if (name.trim().length > 80) {
        return res.status(400).json({
          message: "Name must not exceed 80 characters.",
        });
      }

      req.user.name = name.trim();
      req.user.avatar = name.trim().charAt(0).toUpperCase();
    }

    // Update username
    if (username !== undefined) {
      if (typeof username !== "string") {
        return res.status(400).json({
          message: "Invalid username.",
        });
      }

      const normalizedUsername =
        username.trim().toLowerCase();

      const usernameRegex = /^[a-z0-9_]{3,24}$/;

      if (!usernameRegex.test(normalizedUsername)) {
        return res.status(400).json({
          message:
            "Username must contain 3-24 lowercase letters, numbers or underscores.",
        });
      }

      const existingUsername = await User.exists({
        username: normalizedUsername,
        _id: { $ne: req.user._id },
      });

      if (existingUsername) {
        return res.status(409).json({
          message: "This username is already taken.",
        });
      }

      req.user.username = normalizedUsername;
    }

    // Update bio
    if (bio !== undefined) {
      if (typeof bio !== "string") {
        return res.status(400).json({
          message: "Bio must be text.",
        });
      }

      if (bio.trim().length > 250) {
        return res.status(400).json({
          message: "Bio must not exceed 250 characters.",
        });
      }

      req.user.bio = bio.trim();
    }

    // Update avatar color
    if (avatarColor !== undefined) {
      if (
        typeof avatarColor !== "string" ||
        !/^#[0-9a-fA-F]{6}$/.test(avatarColor)
      ) {
        return res.status(400).json({
          message: "Invalid avatar color.",
        });
      }

      req.user.avatarColor = avatarColor;
    }

    // Update timezone
    if (timezone !== undefined) {
      if (
        typeof timezone !== "string" ||
        !timezone.trim() ||
        timezone.trim().length > 100
      ) {
        return res.status(400).json({
          message: "Invalid timezone.",
        });
      }

      try {
        new Intl.DateTimeFormat("en-US", {
          timeZone: timezone.trim(),
        });
      } catch {
        return res.status(400).json({
          message: "Invalid timezone.",
        });
      }

      req.user.timezone = timezone.trim();
    }

    // Update morning motivation preference
    if (morningMotivation !== undefined) {
      if (typeof morningMotivation !== "boolean") {
        return res.status(400).json({
          message: "Morning motivation must be true or false.",
        });
      }

      req.user.morningMotivation = morningMotivation;
    }

    // Save updated profile
    await req.user.save();

    return res.json({
      message: "Profile updated successfully.",
      user: req.user.toJSON(),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This username is already taken.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    console.error("Profile update error:", error.message);
    return next(error);
  }
}

// ==========================================
// CHANGE PASSWORD
// ==========================================

export async function changePassword(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Unauthorized. Please log in.",
      });
    }

    const { currentPassword, newPassword } =
      req.body || {};

    // Validate required fields
    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({
        message:
          "Current password and new password are required.",
      });
    }

    // Validate current password size
    if (
      Buffer.byteLength(currentPassword, "utf8") > 72
    ) {
      return res.status(400).json({
        message: "Invalid current password.",
      });
    }

    // Validate new password
    if (newPassword.length < 8) {
      return res.status(400).json({
        message:
          "New password must be at least 8 characters.",
      });
    }

    if (
      Buffer.byteLength(newPassword, "utf8") > 72
    ) {
      return res.status(400).json({
        message:
          "New password must not exceed 72 bytes.",
      });
    }

    // Retrieve current account
    const user = await User.findById(
      req.user._id
    ).select("+password");

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    // Check whether the session is still current
    if (
      (user.tokenVersion ?? 0) !==
      (req.user.tokenVersion ?? 0)
    ) {
      return res.status(401).json({
        message:
          "Your session has expired. Please log in again.",
      });
    }

    // Verify current password
    const isMatch = await user.comparePassword(
      currentPassword
    );

    if (!isMatch) {
      return res.status(400).json({
        message: "Current password is incorrect.",
      });
    }

    // Prevent reuse of current password
    const isSamePassword =
      await user.comparePassword(newPassword);

    if (isSamePassword) {
      return res.status(400).json({
        message:
          "New password must be different from your current password.",
      });
    }

    // Hash the new password manually because
    // updateOne does not execute pre-save middleware
    const hashedPassword = await bcrypt.hash(
      newPassword,
      12
    );

    // Update password and invalidate existing
    // sessions in a single atomic operation
    const result = await User.updateOne(
      {
        _id: user._id,
        password: user.password,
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
      }
    );

    if (result.matchedCount !== 1) {
      return res.status(409).json({
        message:
          "Account credentials changed. Please log in and try again.",
      });
    }

    return res.json({
      message:
        "Password changed successfully. Please log in again.",
      requiresLogin: true,
    });
  } catch (error) {
    console.error(
      "Change password error:",
      error.message
    );

    return next(error);
  }
}


import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function requireAuth(req, res, next) {
  try {
    // Read Authorization header
    const authorization =
      req.headers.authorization;

    const headerToken =
      typeof authorization === "string" &&
      authorization.startsWith("Bearer ")
        ? authorization.slice(7).trim()
        : null;

    // Preserve existing EventSource authentication
    const queryToken =
      typeof req.query.token === "string"
        ? req.query.token
        : null;

    const token = headerToken || queryToken;

    // Check token availability
    if (!token) {
      return res.status(401).json({
        message:
          "Authentication token is required.",
      });
    }

    // Verify JWT signature and expiration
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"],
      }
    );

    // Reject malformed or legacy JWT tokens
    if (
      typeof payload !== "object" ||
      typeof payload.userId !== "string" ||
      !Number.isSafeInteger(
        payload.tokenVersion
      ) ||
      payload.tokenVersion < 0
    ) {
      return res.status(401).json({
        message:
          "Your session has expired. Please log in again.",
      });
    }

    // Retrieve authenticated account
    const user = await User.findById(
      payload.userId
    );

    // Reject deleted accounts
    if (!user) {
      return res.status(401).json({
        message: "Account no longer exists.",
      });
    }

    // Compare JWT version with database version
    const currentVersion =
      user.tokenVersion ?? 0;

    if (
      payload.tokenVersion !== currentVersion
    ) {
      return res.status(401).json({
        message:
          "Your session has expired. Please log in again.",
      });
    }

    // Attach authenticated user
    req.user = user;

    return next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError" ||
      error.name === "NotBeforeError" ||
      error.name === "CastError"
    ) {
      return res.status(401).json({
        message:
          "Your session is invalid or has expired.",
      });
    }

    return next(error);
  }
}

import helmet from "helmet";
import rateLimit from "express-rate-limit";

export const securityHeaders = helmet();

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 1000,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  message: {
    message:
      "Too many requests. Please try again later.",
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 30,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  skipSuccessfulRequests: true,

  message: {
    message:
      "Too many authentication attempts. Please try again in 15 minutes.",
  },
});

export function validateRequest(req, res, next) {
  const unsafeKey = (value) => {
    if (!value || typeof value !== "object") {
      return false;
    }

    return Object.keys(value).some((key) => {
      return (
        key.startsWith("$") ||
        key.includes(".") ||
        key === "__proto__" ||
        key === "constructor" ||
        key === "prototype" ||
        unsafeKey(value[key])
      );
    });
  };

  if (
    unsafeKey(req.body) ||
    unsafeKey(req.query) ||
    unsafeKey(req.params)
  ) {
    return res.status(400).json({
      message: "Invalid request parameters.",
    });
  }

  next();
}
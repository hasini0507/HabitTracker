export function notFound(req, res) {
  return res.status(404).json({
    message: "The requested resource was not found.",
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let status =
    err.statusCode ||
    err.status ||
    500;

  let message =
    err.message ||
    "An unexpected error occurred.";

  // MongoDB validation errors
  if (err.name === "ValidationError") {
    status = 400;

    message = Object.values(
      err.errors || {}
    )
      .map((error) => error.message)
      .join(", ");
  }

  // Invalid MongoDB IDs
  if (err.name === "CastError") {
    status = 400;
    message = "Invalid resource identifier.";
  }

  // Duplicate records
  if (err.code === 11000) {
    status = 409;
    message = "This record already exists.";
  }

  // Invalid authentication token
  if (err.name === "JsonWebTokenError") {
    status = 401;
    message = "Invalid authentication token.";
  }

  // Expired authentication token
  if (err.name === "TokenExpiredError") {
    status = 401;

    message =
      "Your session has expired. Please log in again.";
  }

  // Invalid JSON
  if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON request.";
  }

  // Request body too large
  if (err.type === "entity.too.large") {
    status = 413;
    message = "Request body is too large.";
  }

  if (
    !Number.isInteger(status) ||
    status < 400 ||
    status > 599
  ) {
    status = 500;
  }

  if (status >= 500) {
    console.error("[Server Error]", {
      method: req.method,
      path: req.path,
      message: err.message,
    });

    message =
      "Something went wrong. Please try again later.";
  }

  return res.status(status).json({
    message,
  });
}
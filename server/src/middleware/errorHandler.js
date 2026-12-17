import mongoose from "mongoose";
import { ZodError } from "zod";
import { formatZodDetails } from "./validate.js";

export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function normalizeError(error) {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof ZodError) {
    return new AppError(400, "VALIDATION_ERROR", "Request validation failed", formatZodDetails(error));
  }

  if (error instanceof SyntaxError && "body" in error) {
    return new AppError(400, "MALFORMED_JSON", "Request body contains invalid JSON");
  }

  if (error instanceof mongoose.Error.CastError) {
    return new AppError(400, "INVALID_ID", "The supplied identifier is invalid");
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return new AppError(
      400,
      "VALIDATION_ERROR",
      "Request validation failed",
      Object.values(error.errors).map((issue) => ({
        path: issue.path,
        message: issue.message,
      })),
    );
  }

  if (error?.code === 11000) {
    return new AppError(
      409,
      "DUPLICATE_ACTIVE_TICKET",
      "An active ticket already exists for this service and title",
      error.keyValue,
    );
  }

  if (error?.name === "VersionError") {
    return new AppError(409, "VERSION_CONFLICT", "The ticket was updated by another request");
  }

  if (
    error instanceof mongoose.Error.MongooseServerSelectionError ||
    error?.name === "MongoNotConnectedError" ||
    error?.name === "MongoNetworkError" ||
    error?.name === "MongoServerError" ||
    (error?.name === "MongooseError" &&
      /buffering timed out/i.test(error.message))
  ) {
    return new AppError(503, "DATABASE_UNAVAILABLE", "The database is temporarily unavailable");
  }

  return new AppError(500, "INTERNAL_ERROR", "An unexpected error occurred");
}

export function notFoundHandler(_req, _res, next) {
  next(new AppError(404, "NOT_FOUND", "The requested resource was not found"));
}

export function errorHandler(error, _req, res, _next) {
  const normalized = normalizeError(error);
  const response = {
    error: {
      code: normalized.code,
      message: normalized.message,
      details: normalized.details ?? null,
    },
  };

  if (normalized.status >= 500) {
    console.error(error);
  }

  res.status(normalized.status).json(response);
}

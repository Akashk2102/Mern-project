import mongoose from "mongoose";
import { AppError } from "./errorHandler.js";

export function requireDatabaseConnection(_req, _res, next) {
  if (mongoose.connection.readyState !== 1) {
    return next(
      new AppError(
        503,
        "DATABASE_UNAVAILABLE",
        "The database is temporarily unavailable",
      ),
    );
  }

  return next();
}

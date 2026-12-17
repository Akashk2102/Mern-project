import cors from "cors";
import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requireDatabaseConnection } from "./middleware/requireDatabaseConnection.js";
import ticketRoutes from "./routes/ticketRoutes.js";

const app = express();
app.use(helmet());
const allowedOrigins = (
  process.env.CORS_ORIGIN ||
  "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  }),
);
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res
    .status(connected ? 200 : 503)
    .json({
      status: connected ? "ok" : "degraded",
      db: connected ? "connected" : "disconnected",
    });
});
app.use("/api/tickets", requireDatabaseConnection);
app.use("/api/tickets", ticketRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

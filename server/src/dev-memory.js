import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDatabase } from "./config/database.js";
import { loadEnv } from "./config/loadEnv.js";

loadEnv();
const { default: app } = await import("./app.js");
const memoryServer = await MongoMemoryServer.create();
process.env.MONGODB_URI = memoryServer.getUri();

try {
  await connectDatabase();
  const port = Number(process.env.PORT || 3001);
  const server = app.listen(port, () => {
    console.log(`Incident Command Center API listening on port ${port} with in-memory MongoDB`);
  });

  const shutdown = async () => {
    server.close(async () => {
      const mongoose = await import("mongoose");
      await mongoose.default.disconnect();
      await memoryServer.stop();
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  await memoryServer.stop();
  console.error("Failed to start the in-memory API server", error);
  process.exitCode = 1;
}

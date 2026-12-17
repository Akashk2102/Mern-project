import { loadEnv } from "./config/loadEnv.js";
import { connectDatabase } from "./config/database.js";

loadEnv();
const { default: app } = await import("./app.js");
const port = Number(process.env.PORT || 3001);

try {
  await connectDatabase();
  app.listen(port, () => {
    console.log(`Incident Command Center API listening on port ${port}`);
  });
} catch (error) {
  console.error("Failed to start the API server", error);
  process.exitCode = 1;
}

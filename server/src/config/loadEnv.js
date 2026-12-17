import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const configDirectory = dirname(fileURLToPath(import.meta.url));

export function loadEnv() {
  config({
    path: [
      resolve(configDirectory, "../../.env"),
      resolve(configDirectory, "../../../.env"),
    ],
  });
}

import { describe, expect, it } from "vitest";
import { getHealthUrl } from "../api/client.js";

describe("getHealthUrl", () => {
  it("uses the API origin when VITE_API_URL is an absolute URL", () => {
    expect(getHealthUrl("https://api.example.test/api/")).toBe(
      "https://api.example.test/health",
    );
    expect(getHealthUrl("http://127.0.0.1:3001/api")).toBe(
      "http://127.0.0.1:3001/health",
    );
  });

  it("keeps the same-origin health path for relative proxy configuration", () => {
    expect(getHealthUrl("/api")).toBe("/health");
    expect(getHealthUrl("")).toBe("/health");
  });
});

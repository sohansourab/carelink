import { describe, it, expect } from "vitest";
import request from "supertest";

process.env.CLIENT_ORIGIN =
  " https://carelink.example.com/ , https://helper.example.com/// ";

const { default: app } = await import("../src/app.js");

describe("CORS origin handling", () => {
  it.each(["https://carelink.example.com", "https://helper.example.com"])(
    "allows normalized origin %s with credentials on preflight",
    async (origin) => {
      const res = await request(app)
        .options("/api/health")
        .set("Origin", origin)
        .set("Access-Control-Request-Method", "GET");

      expect(res.status).toBe(204);
      expect(res.headers["access-control-allow-origin"]).toBe(origin);
      expect(res.headers["access-control-allow-credentials"]).toBe("true");
    }
  );

  it("does not allow unlisted origins", async () => {
    const res = await request(app)
      .options("/api/health")
      .set("Origin", "https://evil.example.com")
      .set("Access-Control-Request-Method", "GET");

    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { makeApp } from "../support/app.ts";

describe("GET /api/config", () => {
  it("trả environment và version từ APP_ENV và APP_VERSION", async () => {
    const { app } = makeApp({ config: { appEnv: "staging", appVersion: "0f8f7e8abc" } });
    const res = await app.inject({ method: "GET", url: "/api/config" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ environment: "staging", version: "0f8f7e8abc" });
    await app.close();
  });

  it("không lộ cấu hình khác (admin token, base URL)", async () => {
    const { app } = makeApp();
    const res = await app.inject({ method: "GET", url: "/api/config" });
    expect(Object.keys(res.json()).sort()).toEqual(["environment", "version"]);
    await app.close();
  });
});

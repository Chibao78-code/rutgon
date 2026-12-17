import { describe, expect, it } from "vitest";
import { makeApp } from "../support/app.ts";

describe("GET /health", () => {
  it("trả 200 và status ok", async () => {
    const { app } = makeApp();
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
    await app.close();
  });

  it("route không tồn tại trả 404", async () => {
    const { app } = makeApp();
    const res = await app.inject({ method: "GET", url: "/khong-co" });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});

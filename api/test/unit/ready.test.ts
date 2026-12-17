import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { makeApp } from "../support/app.ts";

const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

function start(options: Parameters<typeof makeApp>[0]): FastifyInstance {
  const { app } = makeApp(options);
  apps.push(app);
  return app;
}

describe("GET /ready", () => {
  it("SELECT 1 thành công thì 200", async () => {
    const checkDatabase = vi.fn(async () => {});
    const app = start({ checkDatabase });
    const res = await app.inject({ method: "GET", url: "/ready" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ready" });
    expect(checkDatabase).toHaveBeenCalledTimes(1);
  });

  it("SELECT 1 lỗi thì 503", async () => {
    const app = start({ checkDatabase: async () => Promise.reject(new Error("connect ECONNREFUSED")) });
    const res = await app.inject({ method: "GET", url: "/ready" });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ status: "database-unavailable" });
  });

  it("database không trả lời trong thời gian chờ thì 503", async () => {
    const app = start({ checkDatabase: () => new Promise(() => {}), readyTimeoutMs: 20 });
    const res = await app.inject({ method: "GET", url: "/ready" });
    expect(res.statusCode).toBe(503);
  });

  it("app đang tắt thì 503 và không gọi database", async () => {
    const checkDatabase = vi.fn(async () => {});
    const app = start({ checkDatabase, shutdownState: { shuttingDown: true } });
    const res = await app.inject({ method: "GET", url: "/ready" });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ status: "shutting-down" });
    expect(checkDatabase).not.toHaveBeenCalled();
  });
});

describe("GET /health khi database lỗi", () => {
  it("vẫn 200, vì liveness không phụ thuộc database", async () => {
    const checkDatabase = vi.fn(async () => Promise.reject(new Error("database chết")));
    const app = start({ checkDatabase });
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(checkDatabase).not.toHaveBeenCalled();
  });
});

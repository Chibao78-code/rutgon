import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeApp } from "../support/app.ts";
import { MemoryStore } from "../support/memory-store.ts";

const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

// Lỗi giống lỗi của pg: message chứa IP, cổng, tên bảng, kèm mã lỗi.
function dbError(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

function captureLogs() {
  const lines: string[] = [];
  const logger = { level: "error", stream: { write: (line: string) => void lines.push(line) } };
  return { lines, logger };
}

const GENERIC_500 = {
  statusCode: 500,
  error: "Internal Server Error",
  message: "Có lỗi xảy ra, thử lại sau",
};

describe("lỗi 5xx không lộ chi tiết nội bộ cho client", () => {
  it("store lỗi khi đọc danh sách: 500 với thông báo chung, chi tiết chỉ nằm trong log", async () => {
    const store = new MemoryStore();
    vi.spyOn(store, "list").mockRejectedValue(dbError("connect ECONNREFUSED 10.0.0.5:5432", "ECONNREFUSED"));
    const { lines, logger } = captureLogs();
    const { app } = makeApp({ store, logger });
    apps.push(app);

    const res = await app.inject({ method: "GET", url: "/api/links" });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual(GENERIC_500);
    expect(res.body).not.toContain("10.0.0.5");
    expect(res.body).not.toContain("ECONNREFUSED");
    // Người vận hành vẫn cần nguyên nhân thật để sửa.
    expect(lines.join("")).toContain("connect ECONNREFUSED 10.0.0.5:5432");
  });

  it("store lỗi khi tạo link: không lộ tên bảng hay mã lỗi của PostgreSQL", async () => {
    const store = new MemoryStore();
    vi.spyOn(store, "create").mockRejectedValue(dbError('relation "links" does not exist', "42P01"));
    const { app } = makeApp({ store });
    apps.push(app);

    const res = await app.inject({ method: "POST", url: "/api/links", payload: { url: "https://example.com" } });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual(GENERIC_500);
    expect(res.body).not.toContain("relation");
    expect(res.body).not.toContain("42P01");
  });

  it("store lỗi khi chuyển hướng: 500 với thông báo chung", async () => {
    const store = new MemoryStore();
    vi.spyOn(store, "resolve").mockRejectedValue(dbError('password authentication failed for user "rutgon"', "28P01"));
    const { app } = makeApp({ store });
    apps.push(app);

    const res = await app.inject({ method: "GET", url: "/r/abc" });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual(GENERIC_500);
    expect(res.body).not.toContain("rutgon");
  });
});

describe("lỗi 4xx giữ nguyên thông báo", () => {
  it("400 do schema giữ thông báo của schema", async () => {
    const { app } = makeApp();
    apps.push(app);

    const res = await app.inject({ method: "GET", url: "/api/links?limit=abc" });

    expect(res.statusCode).toBe(400);
    expect(res.json().message).toContain("limit");
  });

  it("429 do rate limit giữ thông báo và header retry-after", async () => {
    const { app } = makeApp({ config: { rateLimitMax: 1 } });
    apps.push(app);
    const post = (url: string) => app.inject({ method: "POST", url: "/api/links", payload: { url } });

    expect((await post("https://example.com/1")).statusCode).toBe(201);
    const res = await post("https://example.com/2");

    expect(res.statusCode).toBe(429);
    expect(res.headers["retry-after"]).toBeDefined();
    expect(res.json().message).toContain("Rate limit exceeded");
  });
});

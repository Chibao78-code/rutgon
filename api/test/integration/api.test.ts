import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../src/app.ts";
import { PgStore } from "../../src/links/pg-store.ts";
import { testConfig, TEST_ADMIN_TOKEN, TEST_BASE_URL } from "../support/app.ts";
import { createDatabase, type TestDatabase } from "./helpers.ts";

let db: TestDatabase;
let app: FastifyInstance;

beforeAll(async () => {
  db = await createDatabase({ migrate: true });
  app = buildApp({
    store: new PgStore(db.pool),
    config: testConfig(),
    checkDatabase: async () => {
      await db.pool.query("SELECT 1");
    },
  });
});

afterAll(async () => {
  await app.close();
  await db.drop();
});

describe("api với PostgreSQL thật", () => {
  it("/ready trả 200 khi SELECT 1 chạy được", async () => {
    const res = await app.inject({ method: "GET", url: "/ready" });
    expect(res.statusCode).toBe(200);
  });

  it("tạo link, chuyển hướng, đếm click, xóa bằng token", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/links",
      payload: { url: "https://example.com/tich-hop" },
    });
    expect(created.statusCode).toBe(201);
    const { code, shortUrl } = created.json();
    expect(shortUrl).toBe(`${TEST_BASE_URL}/r/${code}`);

    const redirect = await app.inject({ method: "GET", url: `/r/${code}` });
    expect(redirect.statusCode).toBe(302);
    expect(redirect.headers.location).toBe("https://example.com/tich-hop");

    const detail = await app.inject({ method: "GET", url: `/api/links/${code}` });
    expect(detail.json().clicks).toBe(1);

    const list = await app.inject({ method: "GET", url: "/api/links?limit=1" });
    expect(list.json().items[0].code).toBe(code);

    const deleted = await app.inject({
      method: "DELETE",
      url: `/api/links/${code}`,
      headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
    });
    expect(deleted.statusCode).toBe(204);

    const gone = await app.inject({ method: "GET", url: `/r/${code}` });
    expect(gone.statusCode).toBe(404);
  });

  it("mã tự chọn đã có trả 409 nhờ khóa chính của database", async () => {
    const first = await app.inject({
      method: "POST",
      url: "/api/links",
      payload: { url: "https://example.com/1", code: "tich-hop-trung" },
    });
    expect(first.statusCode).toBe(201);
    const second = await app.inject({
      method: "POST",
      url: "/api/links",
      payload: { url: "https://example.com/2", code: "tich-hop-trung" },
    });
    expect(second.statusCode).toBe(409);
  });
});

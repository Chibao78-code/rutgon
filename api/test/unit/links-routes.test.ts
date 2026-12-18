import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { CodeTakenError } from "../../src/links/store.ts";
import { MemoryStore } from "../support/memory-store.ts";
import { makeApp, TEST_ADMIN_TOKEN, TEST_BASE_URL } from "../support/app.ts";

const apps: FastifyInstance[] = [];

function track(app: FastifyInstance): FastifyInstance {
  apps.push(app);
  return app;
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

function postLink(app: FastifyInstance, body: unknown, headers: Record<string, string> = {}) {
  return app.inject({ method: "POST", url: "/api/links", payload: body as object, headers });
}

describe("POST /api/links", () => {
  it("tạo link hợp lệ trả 201 và shortUrl đúng", async () => {
    const app = track(makeApp().app);
    const res = await postLink(app, { url: "https://example.com/a?b=1" });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.code).toMatch(/^[0-9A-Za-z]{7}$/);
    expect(body).toMatchObject({
      url: "https://example.com/a?b=1",
      shortUrl: `${TEST_BASE_URL}/r/${body.code}`,
      clicks: 0,
    });
    expect(new Date(body.createdAt).toString()).not.toBe("Invalid Date");
  });

  it("nhận mã tự chọn", async () => {
    const app = track(makeApp().app);
    const res = await postLink(app, { url: "https://example.com", code: "my-link_1" });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ code: "my-link_1", shortUrl: `${TEST_BASE_URL}/r/my-link_1` });
  });

  it.each([
    ["URL sai giao thức", { url: "ftp://example.com" }],
    ["URL không hợp lệ", { url: "khong phai url" }],
    ["URL trỏ về chính rutgon", { url: `${TEST_BASE_URL}/r/abc` }],
    ["thiếu url", {}],
    ["url không phải chuỗi", { url: 123 }],
    ["mã tự chọn sai dạng", { url: "https://example.com", code: "a b" }],
    ["mã tự chọn quá ngắn", { url: "https://example.com", code: "ab" }],
  ])("%s trả 400", async (_name, body) => {
    const app = track(makeApp().app);
    const res = await postLink(app, body);
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toBeTruthy();
  });

  it("mã đã có trả 409", async () => {
    const app = track(makeApp().app);
    expect((await postLink(app, { url: "https://example.com/1", code: "trung" })).statusCode).toBe(201);
    const res = await postLink(app, { url: "https://example.com/2", code: "trung" });
    expect(res.statusCode).toBe(409);
  });

  it("vượt RATE_LIMIT_MAX trả 429", async () => {
    const app = track(makeApp({ config: { rateLimitMax: 2 } }).app);
    expect((await postLink(app, { url: "https://example.com/1" })).statusCode).toBe(201);
    expect((await postLink(app, { url: "https://example.com/2" })).statusCode).toBe(201);
    expect((await postLink(app, { url: "https://example.com/3" })).statusCode).toBe(429);
  });

  it("rate limit chỉ áp cho POST /api/links", async () => {
    const app = track(makeApp({ config: { rateLimitMax: 1 } }).app);
    expect((await postLink(app, { url: "https://example.com/1" })).statusCode).toBe(201);
    for (let i = 0; i < 3; i++) {
      expect((await app.inject({ method: "GET", url: "/api/links" })).statusCode).toBe(200);
    }
  });
});

describe("sinh mã bị trùng", () => {
  it("trùng 2 lần rồi thành công thì vẫn 201", async () => {
    const store = new MemoryStore();
    const create = vi.spyOn(store, "create");
    create.mockRejectedValueOnce(new CodeTakenError("x1")).mockRejectedValueOnce(new CodeTakenError("x2"));
    const app = track(makeApp({ store }).app);
    const res = await postLink(app, { url: "https://example.com" });
    expect(res.statusCode).toBe(201);
    expect(create).toHaveBeenCalledTimes(3);
  });

  it("trùng cả 5 lần thì trả 500 và log lỗi", async () => {
    const store = new MemoryStore();
    const create = vi.spyOn(store, "create").mockRejectedValue(new CodeTakenError("x"));
    const lines: string[] = [];
    const logger = { level: "error", stream: { write: (line: string) => void lines.push(line) } };
    const app = track(makeApp({ store, logger }).app);
    const res = await postLink(app, { url: "https://example.com" });
    expect(res.statusCode).toBe(500);
    expect(create).toHaveBeenCalledTimes(5);
    expect(lines.join("")).toContain("Không sinh được mã ngắn");
  });

  it("mã tự chọn bị trùng không sinh lại", async () => {
    const store = new MemoryStore();
    const create = vi.spyOn(store, "create").mockRejectedValue(new CodeTakenError("trung"));
    const app = track(makeApp({ store }).app);
    const res = await postLink(app, { url: "https://example.com", code: "trung" });
    expect(res.statusCode).toBe(409);
    expect(create).toHaveBeenCalledTimes(1);
  });
});

describe("GET /r/:code", () => {
  it("có mã thì 302, Location đúng URL gốc và clicks tăng 1", async () => {
    const { app, store } = makeApp();
    track(app);
    await store.create({ code: "abc", url: "https://example.com/dich" });
    const res = await app.inject({ method: "GET", url: "/r/abc" });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("https://example.com/dich");
    expect((await store.get("abc"))?.clicks).toBe(1);
  });

  it("không có mã thì 404", async () => {
    const app = track(makeApp().app);
    const res = await app.inject({ method: "GET", url: "/r/khong-co" });
    expect(res.statusCode).toBe(404);
  });
});

// Link checker, công cụ giám sát và curl -I gửi HEAD. Không ai mở link nên không được tính là click.
describe("HEAD /r/:code", () => {
  it("có mã thì 302 và Location đúng nhưng clicks không tăng", async () => {
    const { app, store } = makeApp();
    track(app);
    await store.create({ code: "abc", url: "https://example.com/dich" });
    const res = await app.inject({ method: "HEAD", url: "/r/abc" });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("https://example.com/dich");
    expect((await store.get("abc"))?.clicks).toBe(0);
  });

  it("không có mã thì 404", async () => {
    const app = track(makeApp().app);
    expect((await app.inject({ method: "HEAD", url: "/r/khong-co" })).statusCode).toBe(404);
  });
});

describe("GET /api/links", () => {
  it("mặc định trả 20 dòng, mới nhất trước", async () => {
    const { app, store } = makeApp();
    track(app);
    for (let i = 1; i <= 25; i++) {
      await store.create({ code: `link${i}`, url: `https://example.com/${i}` });
    }
    const res = await app.inject({ method: "GET", url: "/api/links" });
    expect(res.statusCode).toBe(200);
    const { items } = res.json();
    expect(items).toHaveLength(20);
    expect(items[0]).toMatchObject({ code: "link25", shortUrl: `${TEST_BASE_URL}/r/link25`, clicks: 0 });
  });

  it("đúng limit khi truyền ?limit=", async () => {
    const { app, store } = makeApp();
    track(app);
    for (let i = 1; i <= 3; i++) {
      await store.create({ code: `link${i}`, url: `https://example.com/${i}` });
    }
    const res = await app.inject({ method: "GET", url: "/api/links?limit=2" });
    expect(res.json().items.map((item: { code: string }) => item.code)).toEqual(["link3", "link2"]);
  });

  it.each(["0", "101", "abc"])("limit=%s trả 400", async (limit) => {
    const app = track(makeApp().app);
    const res = await app.inject({ method: "GET", url: `/api/links?limit=${limit}` });
    expect(res.statusCode).toBe(400);
  });
});

describe("GET /api/links/:code", () => {
  it("có thì 200 kèm clicks", async () => {
    const { app, store } = makeApp();
    track(app);
    await store.create({ code: "abc", url: "https://example.com" });
    await store.resolve("abc");
    const res = await app.inject({ method: "GET", url: "/api/links/abc" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ code: "abc", url: "https://example.com", clicks: 1 });
  });

  it("không có thì 404", async () => {
    const app = track(makeApp().app);
    expect((await app.inject({ method: "GET", url: "/api/links/khong-co" })).statusCode).toBe(404);
  });
});

describe("DELETE /api/links/:code", () => {
  async function setup(adminToken = TEST_ADMIN_TOKEN) {
    const { app, store } = makeApp({ config: { adminToken } });
    track(app);
    await store.create({ code: "abc", url: "https://example.com" });
    return { app, store };
  }

  it("thiếu token trả 401", async () => {
    const { app } = await setup();
    expect((await app.inject({ method: "DELETE", url: "/api/links/abc" })).statusCode).toBe(401);
  });

  it("sai token trả 401", async () => {
    const { app, store } = await setup();
    const res = await app.inject({
      method: "DELETE",
      url: "/api/links/abc",
      headers: { authorization: "Bearer sai-token-0123456789abcdef" },
    });
    expect(res.statusCode).toBe(401);
    expect(await store.get("abc")).not.toBeNull();
  });

  it("chưa cấu hình ADMIN_TOKEN trả 503", async () => {
    const { app } = await setup("");
    const res = await app.inject({
      method: "DELETE",
      url: "/api/links/abc",
      headers: { authorization: "Bearer " },
    });
    expect(res.statusCode).toBe(503);
  });

  it("đúng token trả 204 và link bị xóa", async () => {
    const { app, store } = await setup();
    const res = await app.inject({
      method: "DELETE",
      url: "/api/links/abc",
      headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
    });
    expect(res.statusCode).toBe(204);
    expect(await store.get("abc")).toBeNull();
  });

  it("đúng token nhưng mã không có trả 404", async () => {
    const { app } = await setup();
    const res = await app.inject({
      method: "DELETE",
      url: "/api/links/khong-co",
      headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
    });
    expect(res.statusCode).toBe(404);
  });
});

describe("rate limit sau proxy", () => {
  function fromProxy(app: FastifyInstance, clientIp: string, remoteAddress = "127.0.0.1") {
    return app.inject({
      method: "POST",
      url: "/api/links",
      payload: { url: "https://example.com" },
      headers: { "x-forwarded-for": clientIp },
      remoteAddress,
    });
  }

  it("TRUST_PROXY_HOPS=1: X-Forwarded-For khác nhau được tính là 2 IP", async () => {
    const app = track(makeApp({ config: { rateLimitMax: 1, trustProxyHops: 1 } }).app);
    expect((await fromProxy(app, "198.51.100.1")).statusCode).toBe(201);
    expect((await fromProxy(app, "198.51.100.2")).statusCode).toBe(201);
    expect((await fromProxy(app, "198.51.100.1")).statusCode).toBe(429);
  });

  it("TRUST_PROXY_HOPS=0: header bị bỏ qua", async () => {
    const app = track(makeApp({ config: { rateLimitMax: 1, trustProxyHops: 0 } }).app);
    expect((await fromProxy(app, "198.51.100.1")).statusCode).toBe(201);
    expect((await fromProxy(app, "198.51.100.2")).statusCode).toBe(429);
  });

  it("TRUST_PROXY_HOPS=1 nhưng kết nối đến từ IP public: header bị bỏ qua", async () => {
    const app = track(makeApp({ config: { rateLimitMax: 1, trustProxyHops: 1 } }).app);
    expect((await fromProxy(app, "198.51.100.1", "203.0.113.9")).statusCode).toBe(201);
    expect((await fromProxy(app, "198.51.100.2", "203.0.113.9")).statusCode).toBe(429);
  });

  // Proxy ghi IP mà nó thấy (198.51.100.1) vào cuối header. Phần bên trái do client tự ghi để lách rate limit.
  it("TRUST_PROXY_HOPS=1: bỏ qua giá trị client tự ghi ở bên trái X-Forwarded-For", async () => {
    const app = track(makeApp({ config: { rateLimitMax: 1, trustProxyHops: 1 } }).app);
    expect((await fromProxy(app, "1.1.1.1, 198.51.100.1")).statusCode).toBe(201);
    expect((await fromProxy(app, "2.2.2.2, 198.51.100.1")).statusCode).toBe(429);
  });
});

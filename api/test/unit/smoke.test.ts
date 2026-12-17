import type { AddressInfo } from "node:net";
import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { runSmoke } from "../../src/smoke/smoke.ts";
import { makeApp, TEST_ADMIN_TOKEN } from "../support/app.ts";
import type { MemoryStore } from "../support/memory-store.ts";

const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

async function listen(app: FastifyInstance): Promise<string> {
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port: 0 });
  return `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
}

async function startRutgon() {
  const { app, store } = makeApp();
  const url = await listen(app);
  return { url, store: store as MemoryStore };
}

function collector() {
  const lines: string[] = [];
  return { lines, log: (line: string) => void lines.push(line) };
}

describe("runSmoke", () => {
  it("chế độ ghi: đủ các bước PASS và dọn link đã tạo", async () => {
    const { url, store } = await startRutgon();
    const { lines, log } = collector();
    const ok = await runSmoke({ baseUrl: url, apiUrl: url, adminToken: TEST_ADMIN_TOKEN, readonly: false, log });
    expect(ok).toBe(true);
    expect(lines.filter((line) => line.startsWith("PASS"))).toHaveLength(8);
    expect(lines.some((line) => line.startsWith("FAIL"))).toBe(false);
    expect(store.links.size).toBe(0);
    expect(lines.join("\n")).not.toContain(TEST_ADMIN_TOKEN);
  });

  it("chế độ chỉ đọc: 4 bước, không tạo link", async () => {
    const { url, store } = await startRutgon();
    const { lines, log } = collector();
    const ok = await runSmoke({ baseUrl: url, apiUrl: url, adminToken: "", readonly: true, log });
    expect(ok).toBe(true);
    expect(lines.filter((line) => line.startsWith("PASS"))).toHaveLength(4);
    expect(store.links.size).toBe(0);
  });

  it("chế độ ghi mà thiếu ADMIN_TOKEN thì lỗi ngay", async () => {
    const { url } = await startRutgon();
    const { lines, log } = collector();
    const ok = await runSmoke({ baseUrl: url, apiUrl: url, adminToken: "", readonly: false, log });
    expect(ok).toBe(false);
    expect(lines.join("\n")).toContain("ADMIN_TOKEN");
  });

  it("sai admin token thì FAIL ở bước xóa link", async () => {
    const { url } = await startRutgon();
    const { lines, log } = collector();
    const ok = await runSmoke({
      baseUrl: url,
      apiUrl: url,
      adminToken: "sai-token-0123456789abcdef",
      readonly: false,
      log,
    });
    expect(ok).toBe(false);
    expect(lines.at(-1)).toMatch(/^FAIL xóa link bằng ADMIN_TOKEN: /);
  });

  it("API_URL trỏ nhầm vào web (trả index.html mã 200) thì FAIL ở /health", async () => {
    const web = Fastify();
    web.get("/*", async (_request, reply) => reply.type("text/html").send("<!doctype html><div id=root></div>"));
    const webUrl = await listen(web);
    const { lines, log } = collector();
    const ok = await runSmoke({ baseUrl: webUrl, apiUrl: webUrl, adminToken: "", readonly: true, log });
    expect(ok).toBe(false);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^FAIL GET \/health: /);
  });

  it("không kết nối được thì FAIL kèm tên bước", async () => {
    const { lines, log } = collector();
    const ok = await runSmoke({
      baseUrl: "http://127.0.0.1:9",
      apiUrl: "http://127.0.0.1:9",
      adminToken: "",
      readonly: true,
      log,
    });
    expect(ok).toBe(false);
    expect(lines[0]).toMatch(/^FAIL GET \/health: /);
  });
});

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PgStore } from "../../src/links/pg-store.ts";
import { CodeTakenError } from "../../src/links/store.ts";
import { createDatabase, type TestDatabase } from "./helpers.ts";

let db: TestDatabase;
let store: PgStore;

beforeAll(async () => {
  db = await createDatabase({ migrate: true });
  store = new PgStore(db.pool);
});

afterAll(async () => {
  await db.drop();
});

beforeEach(async () => {
  await db.pool.query("TRUNCATE links");
});

describe("PgStore", () => {
  it("tạo rồi đọc lại", async () => {
    const created = await store.create({ code: "abc", url: "https://example.com/a" });
    expect(created).toMatchObject({ code: "abc", url: "https://example.com/a", clicks: 0 });
    expect(created.createdAt).toBeInstanceOf(Date);
    expect(await store.get("abc")).toEqual(created);
  });

  it("tạo trùng mã thì ném CodeTakenError", async () => {
    await store.create({ code: "trung", url: "https://example.com/1" });
    await expect(store.create({ code: "trung", url: "https://example.com/2" })).rejects.toBeInstanceOf(
      CodeTakenError,
    );
  });

  it("20 lần resolve song song thì clicks bằng đúng 20", async () => {
    await store.create({ code: "dem", url: "https://example.com" });
    const urls = await Promise.all(Array.from({ length: 20 }, () => store.resolve("dem")));
    expect(urls.every((url) => url === "https://example.com")).toBe(true);
    const link = await store.get("dem");
    expect(link?.clicks).toBe(20);
    expect(typeof link?.clicks).toBe("number");
  });

  it("resolve mã không có thì trả null", async () => {
    expect(await store.resolve("khong-co")).toBeNull();
  });

  it("get mã không có thì trả null", async () => {
    expect(await store.get("khong-co")).toBeNull();
  });

  it("list trả mới nhất trước và đúng limit", async () => {
    for (const code of ["mot", "hai", "bon"]) {
      await store.create({ code, url: `https://example.com/${code}` });
    }
    expect((await store.list(2)).map((link) => link.code)).toEqual(["bon", "hai"]);
    expect(await store.list(10)).toHaveLength(3);
  });

  it("remove mã không có thì trả false, mã có thì true", async () => {
    expect(await store.remove("khong-co")).toBe(false);
    await store.create({ code: "xoa", url: "https://example.com" });
    expect(await store.remove("xoa")).toBe(true);
    expect(await store.get("xoa")).toBeNull();
  });

  it("database chặn mã sai dạng bằng CHECK", async () => {
    await expect(store.create({ code: "a b", url: "https://example.com" })).rejects.toThrow();
  });
});

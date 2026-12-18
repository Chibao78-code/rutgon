import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MigrationError, runMigrations } from "../../src/migrate.ts";
import { createDatabase, MIGRATIONS_DIR, type TestDatabase } from "./helpers.ts";

const databases: TestDatabase[] = [];
const tempDirs: string[] = [];

async function freshDatabase(): Promise<TestDatabase> {
  const db = await createDatabase();
  databases.push(db);
  return db;
}

async function tableExists(db: TestDatabase, table: string): Promise<boolean> {
  const { rows } = await db.pool.query<{ exists: boolean }>(
    "SELECT to_regclass($1) IS NOT NULL AS exists",
    [`public.${table}`],
  );
  return rows[0]?.exists ?? false;
}

async function appliedVersions(db: TestDatabase): Promise<string[]> {
  const { rows } = await db.pool.query<{ version: string }>(
    "SELECT version FROM schema_migrations ORDER BY version",
  );
  return rows.map((row) => row.version);
}

afterEach(async () => {
  await Promise.all(databases.splice(0).map((db) => db.drop()));
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("runMigrations", () => {
  it("database trống: tạo bảng links và ghi 0001_create_links", async () => {
    const db = await freshDatabase();
    expect(await runMigrations(db.pool, MIGRATIONS_DIR)).toEqual(["0001_create_links"]);
    expect(await tableExists(db, "links")).toBe(true);
    expect(await appliedVersions(db)).toEqual(["0001_create_links"]);
  });

  it("chạy lần thứ 2 không lỗi và không thêm dòng mới", async () => {
    const db = await freshDatabase();
    await runMigrations(db.pool, MIGRATIONS_DIR);
    expect(await runMigrations(db.pool, MIGRATIONS_DIR)).toEqual([]);
    expect(await appliedVersions(db)).toEqual(["0001_create_links"]);
  });

  it("2 lần chạy song song: không lỗi, mỗi migration chỉ chạy một lần", async () => {
    const db = await freshDatabase();
    const results = await Promise.all([
      runMigrations(db.pool, MIGRATIONS_DIR),
      runMigrations(db.pool, MIGRATIONS_DIR),
    ]);
    expect(results.flat()).toEqual(["0001_create_links"]);
    expect(await appliedVersions(db)).toEqual(["0001_create_links"]);
  });

  it("file SQL lỗi cú pháp: báo lỗi, rollback file đó, không ghi vào schema_migrations", async () => {
    const db = await freshDatabase();
    const dir = await mkdtemp(join(tmpdir(), "rutgon-migrations-"));
    tempDirs.push(dir);
    await writeFile(join(dir, "0001_ok.sql"), "CREATE TABLE ok_table (id int);\n");
    await writeFile(join(dir, "0002_broken.sql"), "CREATE TABLE half_done (id int);\nSELEC 1;\n");

    const error = await runMigrations(db.pool, dir).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(MigrationError);
    expect((error as MigrationError).version).toBe("0002_broken");
    expect(await tableExists(db, "ok_table")).toBe(true);
    expect(await tableExists(db, "half_done")).toBe(false);
    expect(await appliedVersions(db)).toEqual(["0001_ok"]);
  });

  // Lỗi cú pháp ở test trên chặn cả file ngay lúc parse, nên test đó không phân biệt được runner có
  // transaction hay không. File dưới đây chạy được, rồi câu INSERT của runner bị trùng khóa (23505).
  // Chỉ transaction tường minh mới rollback được bảng mà file đã tạo.
  it("ghi schema_migrations lỗi thì rollback cả SQL của file", async () => {
    const db = await freshDatabase();
    const dir = await mkdtemp(join(tmpdir(), "rutgon-migrations-"));
    tempDirs.push(dir);
    await writeFile(
      join(dir, "0001_tu_ghi.sql"),
      "CREATE TABLE half_done (id int);\nINSERT INTO schema_migrations (version) VALUES ('0001_tu_ghi');\n",
    );

    const error = await runMigrations(db.pool, dir).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(MigrationError);
    expect((error as MigrationError).version).toBe("0001_tu_ghi");
    expect(await tableExists(db, "half_done")).toBe(false);
    expect(await appliedVersions(db)).toEqual([]);
  });

  it("bỏ qua file không theo mẫu NNNN_<ten>.sql", async () => {
    const db = await freshDatabase();
    const dir = await mkdtemp(join(tmpdir(), "rutgon-migrations-"));
    tempDirs.push(dir);
    await writeFile(join(dir, "0001_ok.sql"), "CREATE TABLE ok_table (id int);\n");
    await writeFile(join(dir, "README.md"), "không phải migration\n");
    expect(await runMigrations(db.pool, dir)).toEqual(["0001_ok"]);
  });
});

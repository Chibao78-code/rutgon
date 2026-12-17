import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pool } from "pg";

// Số khóa cho pg_advisory_lock. Mọi tiến trình migration của rutgon dùng chung số này,
// nên 2 pod khởi động cùng lúc sẽ chạy lần lượt, không chồng lên nhau.
const MIGRATION_LOCK_KEY = 7_265_701;
const MIGRATION_FILE = /^(\d{4}_[A-Za-z0-9_-]+)\.sql$/;

export class MigrationError extends Error {
  readonly version: string;

  constructor(version: string, cause: unknown) {
    super(`Migration ${version} lỗi: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    this.name = "MigrationError";
    this.version = version;
  }
}

// Chạy lần lượt các file NNNN_<ten>.sql chưa có trong schema_migrations, mỗi file một transaction.
// Trả danh sách phiên bản vừa chạy.
export async function runMigrations(pool: Pool, dir: string): Promise<string[]> {
  const versions = (await readdir(dir))
    .map((file) => MIGRATION_FILE.exec(file)?.[1])
    .filter((version): version is string => version !== undefined)
    .sort();

  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_KEY]);
    try {
      await client.query(
        `CREATE TABLE IF NOT EXISTS schema_migrations (
           version    text PRIMARY KEY,
           applied_at timestamptz NOT NULL DEFAULT now()
         )`,
      );
      const { rows } = await client.query<{ version: string }>("SELECT version FROM schema_migrations");
      const done = new Set(rows.map((row) => row.version));

      const applied: string[] = [];
      for (const version of versions) {
        if (done.has(version)) {
          continue;
        }
        const sql = await readFile(join(dir, `${version}.sql`), "utf8");
        await client.query("BEGIN");
        try {
          await client.query(sql);
          await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [version]);
          await client.query("COMMIT");
        } catch (err) {
          await client.query("ROLLBACK");
          throw new MigrationError(version, err);
        }
        applied.push(version);
      }
      return applied;
    } finally {
      await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_KEY]);
    }
  } finally {
    client.release();
  }
}

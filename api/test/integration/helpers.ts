import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { inject } from "vitest";
import { runMigrations } from "../../src/migrate.ts";

export const MIGRATIONS_DIR = fileURLToPath(new URL("../../migrations/", import.meta.url));

export interface TestDatabase {
  pool: Pool;
  databaseUrl: string;
  drop(): Promise<void>;
}

// Tạo một database riêng (rutgon_test_<chuỗi ngẫu nhiên>) trên container PostgreSQL chung,
// để test không phụ thuộc thứ tự chạy và không dùng chung dữ liệu.
export async function createDatabase(options: { migrate?: boolean } = {}): Promise<TestDatabase> {
  const adminUrl = inject("adminDatabaseUrl");
  const name = `rutgon_test_${randomBytes(6).toString("hex")}`;
  const admin = new Pool({ connectionString: adminUrl, max: 1 });
  try {
    await admin.query(`CREATE DATABASE ${name}`);
  } finally {
    await admin.end();
  }

  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const databaseUrl = url.toString();
  const pool = new Pool({ connectionString: databaseUrl });
  if (options.migrate) {
    await runMigrations(pool, MIGRATIONS_DIR);
  }

  return {
    pool,
    databaseUrl,
    async drop() {
      await pool.end();
      const cleanup = new Pool({ connectionString: adminUrl, max: 1 });
      try {
        await cleanup.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      } finally {
        await cleanup.end();
      }
    },
  };
}

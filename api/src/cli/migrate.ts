// Lệnh migration: node src/cli/migrate.ts (dev) hoặc node dist/cli/migrate.js (image).
// Đọc DATABASE_URL, chờ database sẵn sàng tối đa MIGRATE_WAIT_SECONDS giây, chạy migration, thoát mã 0 hoặc 1.
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { runMigrations } from "../migrate.ts";

// Tính theo vị trí file nên đúng cho cả src/cli/ (dev) lẫn dist/cli/ (image).
const MIGRATIONS_DIR = fileURLToPath(new URL("../../migrations/", import.meta.url));

// Lỗi kết nối tạm thời (database chưa lên) thì thử lại. Lỗi khác (sai mật khẩu, sai tên database) thì dừng ngay.
const RETRYABLE = new Set(["ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "EAI_AGAIN", "ETIMEDOUT", "57P03"]);

function errorCode(err: unknown): string | undefined {
  return typeof err === "object" && err !== null && "code" in err ? String(err.code) : undefined;
}

function log(message: string): void {
  console.log(JSON.stringify({ time: new Date().toISOString(), msg: message }));
}

async function waitForDatabase(pool: Pool, waitSeconds: number): Promise<void> {
  const deadline = Date.now() + waitSeconds * 1000;
  for (;;) {
    try {
      await pool.query("SELECT 1");
      return;
    } catch (err) {
      if (!RETRYABLE.has(errorCode(err) ?? "") || Date.now() >= deadline) {
        throw err;
      }
      log("Database chưa sẵn sàng, thử lại sau 1 giây");
      await sleep(1000);
    }
  }
}

async function main(): Promise<number> {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (databaseUrl === "") {
    console.error("Cấu hình sai: DATABASE_URL (bắt buộc, chưa đặt)");
    return 1;
  }
  const waitRaw = process.env.MIGRATE_WAIT_SECONDS ?? "60";
  const waitSeconds = Number(waitRaw);
  if (!/^\d+$/.test(waitRaw)) {
    console.error("Cấu hình sai: MIGRATE_WAIT_SECONDS (phải là số nguyên không âm)");
    return 1;
  }

  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    await waitForDatabase(pool, waitSeconds);
    const applied = await runMigrations(pool, MIGRATIONS_DIR);
    log(applied.length > 0 ? `Đã chạy migration: ${applied.join(", ")}` : "Không có migration mới");
    return 0;
  } catch (err) {
    // Không in DATABASE_URL. Thông báo lỗi của pg không chứa mật khẩu.
    console.error(`Migration thất bại: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  } finally {
    await pool.end();
  }
}

process.exitCode = await main();

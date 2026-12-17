import { Pool } from "pg";
import { buildApp } from "./app.ts";
import { ConfigError, describeConfig, loadConfig, type Config } from "./config.ts";
import { PgStore } from "./links/pg-store.ts";
import { createShutdown, type ShutdownState } from "./shutdown.ts";

let config: Config;
try {
  config = loadConfig(process.env);
} catch (err) {
  if (err instanceof ConfigError) {
    // Chỉ in tên biến và lý do, không in giá trị.
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}

// connectionTimeoutMillis: không chờ mãi khi database không trả lời.
const pool = new Pool({ connectionString: config.databaseUrl, connectionTimeoutMillis: 5000 });
const shutdownState: ShutdownState = { shuttingDown: false };
const app = buildApp({
  store: new PgStore(pool),
  config,
  checkDatabase: () => pool.query("SELECT 1"),
  shutdownState,
  logger: { level: config.logLevel },
});

// Kết nối đang rảnh bị database đóng (ví dụ PostgreSQL restart): ghi log thay vì làm sập process.
pool.on("error", (err) => app.log.error({ err }, "Kết nối PostgreSQL đang rảnh bị lỗi"));
app.addHook("onClose", async () => {
  await pool.end();
});

app.log.info({ config: describeConfig(config) }, "Đã nạp cấu hình");

// Trong container, node là PID 1: không có handler thì SIGTERM bị bỏ qua và Docker phải kill sau thời gian chờ.
const shutdown = createShutdown(app, shutdownState, config.shutdownTimeoutMs);
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

try {
  await app.listen({ port: config.port, host: config.host });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

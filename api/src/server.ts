import { Pool } from "pg";
import { buildApp } from "./app.ts";
import { ConfigError, loadConfig, type Config } from "./config.ts";
import { PgStore } from "./links/pg-store.ts";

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

const pool = new Pool({ connectionString: config.databaseUrl });
const app = buildApp({ store: new PgStore(pool), config, logger: { level: config.logLevel } });

// Kết nối đang rảnh bị database đóng (ví dụ PostgreSQL restart): ghi log thay vì làm sập process.
pool.on("error", (err) => app.log.error({ err }, "Kết nối PostgreSQL đang rảnh bị lỗi"));
app.addHook("onClose", async () => {
  await pool.end();
});

try {
  await app.listen({ port: config.port, host: config.host });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

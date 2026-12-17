import { buildApp } from "./app.ts";

// Task 2 sẽ thay phần đọc biến môi trường này bằng config.ts.
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";
const app = buildApp({ logger: { level: process.env.LOG_LEVEL ?? "info" } });

try {
  await app.listen({ port, host });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

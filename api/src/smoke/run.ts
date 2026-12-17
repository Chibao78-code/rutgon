// Smoke test: node dist/smoke/run.js (trong image api) hoặc node src/smoke/run.ts (dev).
// Biến: BASE_URL (web), API_URL (api), ADMIN_TOKEN (chế độ ghi), SMOKE_READONLY=true (chỉ đọc).
import { runSmoke } from "./smoke.ts";

const baseUrl = process.env.BASE_URL ?? "";
const apiUrl = process.env.API_URL ?? "";

if (baseUrl === "" || apiUrl === "") {
  console.error("Cấu hình sai: cần BASE_URL (địa chỉ web) và API_URL (địa chỉ thẳng của api)");
  process.exitCode = 2;
} else {
  const ok = await runSmoke({
    baseUrl,
    apiUrl,
    adminToken: process.env.ADMIN_TOKEN ?? "",
    readonly: process.env.SMOKE_READONLY === "true",
  });
  process.exitCode = ok ? 0 : 1;
}

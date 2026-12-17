import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/unit/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // Các file này chạy với PostgreSQL thật hoặc là điểm khởi động process.
      // Integration test (make test-integration) kiểm chúng, unit test thì không. Lý do ở test/README.md.
      exclude: [
        "src/server.ts",
        "src/healthcheck.ts",
        "src/smoke/run.ts",
        "src/cli/**",
        "src/migrate.ts",
        "src/links/pg-store.ts",
      ],
      reporter: ["text", "html"],
      thresholds: { lines: 80 },
    },
  },
});

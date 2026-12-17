import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/integration/**/*.test.ts"],
    environment: "node",
    // Khởi động một container PostgreSQL cho cả bộ test (Testcontainers).
    globalSetup: "test/integration/global-setup.ts",
    // Lần đầu phải kéo image PostgreSQL nên khởi động có thể mất vài chục giây.
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});

import type { FastifyInstance } from "fastify";
import { buildApp, type AppOptions } from "../../src/app.ts";
import type { AppConfig } from "../../src/config.ts";
import type { LinkStore } from "../../src/links/store.ts";
import { MemoryStore } from "./memory-store.ts";

export const TEST_BASE_URL = "http://short.test";
export const TEST_ADMIN_TOKEN = "test-admin-token-0123456789";

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    publicBaseUrl: TEST_BASE_URL,
    adminToken: TEST_ADMIN_TOKEN,
    rateLimitMax: 1000,
    trustProxyHops: 0,
    ...overrides,
  };
}

export interface MakeAppOptions {
  config?: Partial<AppConfig>;
  store?: LinkStore;
  logger?: AppOptions["logger"];
}

// Mỗi test tạo app mới, để bộ đếm rate limit và dữ liệu không dính sang test khác.
export function makeApp(options: MakeAppOptions = {}): { app: FastifyInstance; store: LinkStore } {
  const store = options.store ?? new MemoryStore();
  const app = buildApp({ store, config: testConfig(options.config), logger: options.logger });
  return { app, store };
}

import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import type { AppConfig } from "./config.ts";
import { errorHandler } from "./error-handler.ts";
import { healthRoutes } from "./health.ts";
import { linkRoutes } from "./links/routes.ts";
import type { LinkStore } from "./links/store.ts";
import type { ShutdownState } from "./shutdown.ts";
import { trustProxy } from "./trust-proxy.ts";

export interface AppOptions {
  store: LinkStore;
  config: AppConfig;
  /** Chạy SELECT 1 cho /ready. */
  checkDatabase: () => Promise<unknown>;
  shutdownState?: ShutdownState;
  readyTimeoutMs?: number;
  logger?: FastifyServerOptions["logger"];
}

// Tạo app và đăng ký route. Không mở cổng mạng, để test gọi bằng app.inject().
export function buildApp({
  store,
  config,
  checkDatabase,
  shutdownState = { shuttingDown: false },
  readyTimeoutMs = 2000,
  logger,
}: AppOptions): FastifyInstance {
  const app = Fastify({
    logger: logger ?? false,
    trustProxy: trustProxy(config.trustProxyHops),
  });

  // Đặt trước mọi route: route nhận error handler lúc được đăng ký.
  app.setErrorHandler(errorHandler);

  app.register(healthRoutes, { checkDatabase, shutdownState, readyTimeoutMs });

  // Cấu hình runtime cho web: chân trang hiện bản nào đang chạy ở môi trường nào.
  app.get("/api/config", async () => ({ environment: config.appEnv, version: config.appVersion }));

  // global: false nên chỉ route có config.rateLimit (POST /api/links) bị giới hạn.
  app.register(rateLimit, { global: false });
  app.register(linkRoutes, { store, config });

  return app;
}

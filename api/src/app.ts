import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import type { AppConfig } from "./config.ts";
import { errorHandler } from "./error-handler.ts";
import { linkRoutes } from "./links/routes.ts";
import type { LinkStore } from "./links/store.ts";
import { trustProxy } from "./trust-proxy.ts";

export interface AppOptions {
  store: LinkStore;
  config: AppConfig;
  logger?: FastifyServerOptions["logger"];
}

// Tạo app và đăng ký route. Không mở cổng mạng, để test gọi bằng app.inject().
export function buildApp({ store, config, logger }: AppOptions): FastifyInstance {
  const app = Fastify({
    logger: logger ?? false,
    trustProxy: trustProxy(config.trustProxyHops),
  });

  // Đặt trước mọi route: route nhận error handler lúc được đăng ký.
  app.setErrorHandler(errorHandler);

  // Liveness: chỉ trả lời process còn sống, không gọi database.
  app.get("/health", async () => ({ status: "ok" }));

  // global: false nên chỉ route có config.rateLimit (POST /api/links) bị giới hạn.
  app.register(rateLimit, { global: false });
  app.register(linkRoutes, { store, config });

  return app;
}

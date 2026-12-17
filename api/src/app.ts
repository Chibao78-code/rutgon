import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";

export interface AppOptions {
  logger?: FastifyServerOptions["logger"];
}

// Tạo app và đăng ký route. Không mở cổng mạng, để test gọi bằng app.inject().
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  // Liveness: chỉ trả lời process còn sống, không gọi database.
  app.get("/health", async () => ({ status: "ok" }));

  return app;
}

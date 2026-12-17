import type { FastifyInstance } from "fastify";
import type { ShutdownState } from "./shutdown.ts";

export interface HealthRoutesOptions {
  /** Chạy SELECT 1. Lỗi thì /ready trả 503. */
  checkDatabase: () => Promise<unknown>;
  shutdownState: ShutdownState;
  /** Database không trả lời trong khoảng này thì coi như chưa sẵn sàng. */
  readyTimeoutMs: number;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`quá ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function healthRoutes(
  app: FastifyInstance,
  { checkDatabase, shutdownState, readyTimeoutMs }: HealthRoutesOptions,
) {
  // Liveness: chỉ trả lời process còn sống, không gọi database.
  // Nếu liveness gọi database, database chậm sẽ làm Kubernetes restart mọi pod mà không sửa được gì.
  app.get("/health", async () => ({ status: "ok" }));

  // Readiness: sẵn sàng nhận request khi database trả lời và app không đang tắt.
  app.get("/ready", async (request, reply) => {
    if (shutdownState.shuttingDown) {
      return reply.code(503).send({ status: "shutting-down" });
    }
    try {
      await withTimeout(checkDatabase(), readyTimeoutMs);
      return { status: "ready" };
    } catch (err) {
      request.log.warn({ reason: err instanceof Error ? err.message : String(err) }, "Database chưa sẵn sàng");
      return reply.code(503).send({ status: "database-unavailable" });
    }
  });
}

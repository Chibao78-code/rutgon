import type { FastifyInstance } from "fastify";

export interface ShutdownState {
  shuttingDown: boolean;
}

// Tắt an toàn khi nhận SIGTERM hoặc SIGINT:
// 1. Đặt cờ đang tắt để /ready trả 503 (Kubernetes ngừng gửi traffic vào pod).
// 2. app.close(): request mới nhận 503, request đang chạy được chờ xong, rồi hook onClose đóng pool PostgreSQL.
// 3. Thoát mã 0. Quá timeoutMs mà chưa xong thì thoát mã 1.
export function createShutdown(
  app: FastifyInstance,
  state: ShutdownState,
  timeoutMs: number,
  exit: (code: number) => void = process.exit,
) {
  return async (signal: string): Promise<void> => {
    if (state.shuttingDown) {
      return;
    }
    state.shuttingDown = true;
    app.log.info({ signal }, "Nhận tín hiệu, đang tắt");
    const force = setTimeout(() => {
      app.log.error({ timeoutMs }, "Tắt quá thời gian chờ, thoát ngay");
      exit(1);
    }, timeoutMs);
    force.unref();
    try {
      await app.close();
    } catch (err) {
      clearTimeout(force);
      app.log.error({ err }, "Tắt bị lỗi");
      exit(1);
      return;
    }
    clearTimeout(force);
    exit(0);
  };
}

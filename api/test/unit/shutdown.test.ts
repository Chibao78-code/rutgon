import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createShutdown, type ShutdownState } from "../../src/shutdown.ts";

// App giả: chỉ cần log và close, đủ để kiểm thứ tự tắt mà không mở cổng mạng.
function fakeApp(close: () => Promise<void>) {
  const log = { info: vi.fn(), error: vi.fn() };
  const app = { log, close: vi.fn(close) };
  return { app, typed: app as unknown as FastifyInstance };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("createShutdown", () => {
  it("đặt cờ đang tắt, gọi app.close() rồi exit(0)", async () => {
    const state: ShutdownState = { shuttingDown: false };
    let flagDuringClose = false;
    const { app, typed } = fakeApp(async () => {
      flagDuringClose = state.shuttingDown;
    });
    const exit = vi.fn();
    await createShutdown(typed, state, 1000, exit)("SIGTERM");
    expect(flagDuringClose).toBe(true);
    expect(app.close).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
    expect(app.log.info).toHaveBeenCalledWith({ signal: "SIGTERM" }, "Nhận tín hiệu, đang tắt");
  });

  it("gọi 2 lần chỉ tắt 1 lần", async () => {
    const state: ShutdownState = { shuttingDown: false };
    const { app, typed } = fakeApp(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdown(typed, state, 1000, exit);
    await Promise.all([shutdown("SIGTERM"), shutdown("SIGINT")]);
    expect(app.close).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it("quá thời gian chờ thì exit(1)", async () => {
    vi.useFakeTimers();
    const state: ShutdownState = { shuttingDown: false };
    const { typed } = fakeApp(() => new Promise(() => {})); // request đang chạy không bao giờ xong
    const exit = vi.fn();
    void createShutdown(typed, state, 5000, exit)("SIGTERM");
    await vi.advanceTimersByTimeAsync(4999);
    expect(exit).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("app.close() lỗi thì log lỗi và exit(1)", async () => {
    const state: ShutdownState = { shuttingDown: false };
    const { app, typed } = fakeApp(async () => Promise.reject(new Error("đóng pool lỗi")));
    const exit = vi.fn();
    await createShutdown(typed, state, 1000, exit)("SIGTERM");
    expect(app.log.error).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
  });
});

import { describe, expect, it } from "vitest";
import { ConfigError, describeConfig, loadConfig } from "../../src/config.ts";

const VALID = {
  DATABASE_URL: "postgres://rutgon:mat-khau-bi-mat@localhost:5432/rutgon",
  PUBLIC_BASE_URL: "http://localhost:8080",
};

function configError(env: Record<string, string | undefined>): ConfigError {
  try {
    loadConfig(env);
  } catch (err) {
    if (err instanceof ConfigError) {
      return err;
    }
    throw err;
  }
  throw new Error("loadConfig không báo lỗi");
}

describe("loadConfig", () => {
  it("dùng giá trị mặc định khi chỉ có biến bắt buộc", () => {
    expect(loadConfig(VALID)).toEqual({
      port: 3000,
      host: "0.0.0.0",
      logLevel: "info",
      databaseUrl: VALID.DATABASE_URL,
      publicBaseUrl: "http://localhost:8080",
      adminToken: "",
      rateLimitMax: 30,
      trustProxyHops: 0,
      appEnv: "local",
      appVersion: "dev",
      shutdownTimeoutMs: 20000,
    });
  });

  it("đọc đủ các biến khi được đặt", () => {
    const config = loadConfig({
      ...VALID,
      PORT: "4000",
      HOST: "127.0.0.1",
      LOG_LEVEL: "debug",
      ADMIN_TOKEN: "a".repeat(16),
      RATE_LIMIT_MAX: "5",
      TRUST_PROXY_HOPS: "1",
      APP_ENV: "compose",
      APP_VERSION: "0f8f7e8abc",
      SHUTDOWN_TIMEOUT_MS: "5000",
    });
    expect(config).toMatchObject({
      port: 4000,
      host: "127.0.0.1",
      logLevel: "debug",
      adminToken: "a".repeat(16),
      rateLimitMax: 5,
      trustProxyHops: 1,
      appEnv: "compose",
      appVersion: "0f8f7e8abc",
      shutdownTimeoutMs: 5000,
    });
  });

  it("bỏ dấu / ở cuối PUBLIC_BASE_URL", () => {
    expect(loadConfig({ ...VALID, PUBLIC_BASE_URL: "https://rutgon.example/" }).publicBaseUrl).toBe(
      "https://rutgon.example",
    );
  });

  it("thiếu DATABASE_URL và PUBLIC_BASE_URL thì lỗi liệt kê đúng 2 tên biến", () => {
    const err = configError({});
    expect(err.variables).toEqual(["DATABASE_URL", "PUBLIC_BASE_URL"]);
    expect(err.message).toContain("DATABASE_URL");
    expect(err.message).toContain("PUBLIC_BASE_URL");
  });

  it("biến bắt buộc là chuỗi rỗng thì coi như thiếu", () => {
    expect(configError({ DATABASE_URL: "", PUBLIC_BASE_URL: "" }).variables).toEqual([
      "DATABASE_URL",
      "PUBLIC_BASE_URL",
    ]);
  });

  it("ADMIN_TOKEN ngắn hơn 16 ký tự thì lỗi", () => {
    expect(configError({ ...VALID, ADMIN_TOKEN: "ngan-qua" }).variables).toEqual(["ADMIN_TOKEN"]);
  });

  it.each([
    ["PORT", "abc"],
    ["PORT", "70000"],
    ["LOG_LEVEL", "loud"],
    ["RATE_LIMIT_MAX", "0"],
    ["RATE_LIMIT_MAX", "1.5"],
    ["TRUST_PROXY_HOPS", "-1"],
    ["SHUTDOWN_TIMEOUT_MS", "0"],
    ["SHUTDOWN_TIMEOUT_MS", "abc"],
    ["DATABASE_URL", "mysql://localhost/rutgon"],
    ["PUBLIC_BASE_URL", "ftp://localhost"],
    ["PUBLIC_BASE_URL", "khong-phai-url"],
  ])("%s=%s không hợp lệ thì lỗi", (name, value) => {
    expect(configError({ ...VALID, [name]: value }).variables).toEqual([name]);
  });

  it("thông báo lỗi không chứa giá trị của biến", () => {
    const err = configError({
      DATABASE_URL: "mysql://user:mat-khau-bi-mat@db/rutgon",
      PUBLIC_BASE_URL: VALID.PUBLIC_BASE_URL,
      ADMIN_TOKEN: "token-ngan",
    });
    expect(err.variables).toEqual(["DATABASE_URL", "ADMIN_TOKEN"]);
    expect(err.message).not.toContain("mat-khau-bi-mat");
    expect(err.message).not.toContain("token-ngan");
  });
});

describe("describeConfig", () => {
  it("tóm tắt cấu hình để ghi log, không chứa admin token và mật khẩu database", () => {
    const config = loadConfig({ ...VALID, ADMIN_TOKEN: "token-bi-mat-0123456789", APP_ENV: "compose" });
    const summary = describeConfig(config);
    expect(summary).toMatchObject({
      appEnv: "compose",
      adminToken: "đã đặt",
      database: { host: "localhost", port: 5432, name: "rutgon" },
    });
    const text = JSON.stringify(summary);
    expect(text).not.toContain("token-bi-mat-0123456789");
    expect(text).not.toContain("mat-khau-bi-mat");
    expect(text).not.toContain("postgres://");
  });

  it("ADMIN_TOKEN rỗng thì ghi chưa đặt", () => {
    expect(describeConfig(loadConfig(VALID)).adminToken).toBe("chưa đặt");
  });
});

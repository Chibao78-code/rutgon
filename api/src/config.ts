export interface Config {
  port: number;
  host: string;
  logLevel: string;
  databaseUrl: string;
  publicBaseUrl: string;
  adminToken: string;
  rateLimitMax: number;
  trustProxyHops: number;
}

// Phần cấu hình buildApp cần. server.ts truyền cả Config, test chỉ cần các trường này.
export type AppConfig = Pick<Config, "publicBaseUrl" | "adminToken" | "rateLimitMax" | "trustProxyHops">;

type Env = Record<string, string | undefined>;

const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"];
const MIN_ADMIN_TOKEN_LENGTH = 16;

// Lỗi cấu hình chỉ chứa tên biến và lý do, không chứa giá trị (giá trị có thể là secret).
export class ConfigError extends Error {
  readonly variables: string[];

  constructor(problems: { name: string; reason: string }[]) {
    super(
      `Cấu hình sai: ${problems.map((p) => `${p.name} (${p.reason})`).join(", ")}`,
    );
    this.name = "ConfigError";
    this.variables = problems.map((p) => p.name);
  }
}

export function loadConfig(env: Env): Config {
  const problems: { name: string; reason: string }[] = [];

  const value = (name: string): string | undefined => {
    const raw = env[name];
    return raw === undefined || raw === "" ? undefined : raw;
  };

  const required = (name: string): string => {
    const raw = value(name);
    if (raw === undefined) {
      problems.push({ name, reason: "bắt buộc, chưa đặt" });
      return "";
    }
    return raw;
  };

  const integer = (name: string, fallback: number, min: number, max: number): number => {
    const raw = value(name);
    if (raw === undefined) {
      return fallback;
    }
    const parsed = Number(raw);
    if (!/^-?\d+$/.test(raw) || parsed < min || parsed > max) {
      problems.push({ name, reason: `phải là số nguyên từ ${min} đến ${max}` });
      return fallback;
    }
    return parsed;
  };

  const url = (name: string, protocols: string[]): string => {
    const raw = required(name);
    if (raw === "") {
      return "";
    }
    try {
      if (protocols.includes(new URL(raw).protocol)) {
        return raw;
      }
    } catch {
      // rơi xuống dòng báo lỗi bên dưới
    }
    problems.push({ name, reason: `phải là URL ${protocols.join(" hoặc ")}` });
    return "";
  };

  const port = integer("PORT", 3000, 1, 65535);
  const host = value("HOST") ?? "0.0.0.0";

  const logLevel = value("LOG_LEVEL") ?? "info";
  if (!LOG_LEVELS.includes(logLevel)) {
    problems.push({ name: "LOG_LEVEL", reason: `phải là một trong ${LOG_LEVELS.join(", ")}` });
  }

  const databaseUrl = url("DATABASE_URL", ["postgres:", "postgresql:"]);
  const publicBaseUrl = url("PUBLIC_BASE_URL", ["http:", "https:"]).replace(/\/+$/, "");

  const adminToken = value("ADMIN_TOKEN") ?? "";
  if (adminToken !== "" && adminToken.length < MIN_ADMIN_TOKEN_LENGTH) {
    problems.push({ name: "ADMIN_TOKEN", reason: `tối thiểu ${MIN_ADMIN_TOKEN_LENGTH} ký tự` });
  }

  const rateLimitMax = integer("RATE_LIMIT_MAX", 30, 1, 1_000_000);
  const trustProxyHops = integer("TRUST_PROXY_HOPS", 0, 0, 10);

  if (problems.length > 0) {
    throw new ConfigError(problems);
  }

  return { port, host, logLevel, databaseUrl, publicBaseUrl, adminToken, rateLimitMax, trustProxyHops };
}

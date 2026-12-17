import { randomBytes } from "node:crypto";

export interface SmokeOptions {
  /** Địa chỉ của web, đi qua nginx giống người dùng. Dùng cho /api/... và /r/... */
  baseUrl: string;
  /** Địa chỉ thẳng của api, dùng cho /health và /ready (2 route này không đi qua nginx). */
  apiUrl: string;
  /** Cần ở chế độ ghi để xóa link vừa tạo. */
  adminToken: string;
  /** true: chỉ đọc (production), không tạo hay xóa dữ liệu. */
  readonly: boolean;
  log?: (line: string) => void;
  timeoutMs?: number;
}

class SmokeFailure extends Error {}

interface Step {
  name: string;
  run: () => Promise<void>;
}

function expectStatus(res: Response, status: number): void {
  if (res.status !== status) {
    throw new SmokeFailure(`mong đợi HTTP ${status}, nhận ${res.status}`);
  }
}

async function discard(res: Response): Promise<void> {
  await res.arrayBuffer();
}

// Kiểm cả nội dung: nginx trả index.html mã 200 cho đường dẫn lạ, nên chỉ xem mã HTTP sẽ báo xanh sai.
async function readJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body === "object" && body !== null && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
  } catch {
    // rơi xuống dòng báo lỗi bên dưới
  }
  throw new SmokeFailure(`body không phải JSON object, bắt đầu bằng ${JSON.stringify(text.slice(0, 40))}`);
}

function connectionError(err: unknown): string {
  if (!(err instanceof Error)) {
    return String(err);
  }
  const cause = err.cause as { code?: unknown } | undefined;
  return typeof cause?.code === "string" ? `${err.message} (${cause.code})` : err.message;
}

// Smoke test cho hệ đang chạy. In PASS hoặc FAIL cho từng bước, dừng ở bước lỗi đầu tiên.
// Trả true khi mọi bước xanh.
export async function runSmoke(options: SmokeOptions): Promise<boolean> {
  const log = options.log ?? ((line: string) => console.log(line));
  const base = options.baseUrl.replace(/\/+$/, "");
  const api = options.apiUrl.replace(/\/+$/, "");
  const timeoutMs = options.timeoutMs ?? 10_000;
  // redirect: "manual" để thấy mã 302. Mặc định fetch đi theo chuyển hướng và trả trang đích.
  const call = (url: string, init: RequestInit = {}) =>
    fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });

  if (!options.readonly && options.adminToken === "") {
    log("FAIL cấu hình: chế độ ghi cần ADMIN_TOKEN để xóa link vừa tạo (hoặc đặt SMOKE_READONLY=true)");
    return false;
  }

  const target = `https://example.com/smoke-${randomBytes(6).toString("hex")}`;
  let code = "";
  const linkPath = () => `${base}/api/links/${encodeURIComponent(code)}`;
  const shortPath = () => `${base}/r/${encodeURIComponent(code)}`;

  const steps: Step[] = [
    {
      name: "GET /health",
      run: async () => {
        const res = await call(`${api}/health`);
        expectStatus(res, 200);
        const body = await readJson(res);
        if (body.status !== "ok") {
          throw new SmokeFailure(`status là ${JSON.stringify(body.status)}, mong đợi "ok"`);
        }
      },
    },
    {
      name: "GET /ready",
      run: async () => {
        const res = await call(`${api}/ready`);
        expectStatus(res, 200);
        const body = await readJson(res);
        if (body.status !== "ready") {
          throw new SmokeFailure(`status là ${JSON.stringify(body.status)}, mong đợi "ready"`);
        }
      },
    },
    {
      name: "GET /api/config",
      run: async () => {
        const res = await call(`${base}/api/config`);
        expectStatus(res, 200);
        const body = await readJson(res);
        if (typeof body.environment !== "string" || typeof body.version !== "string") {
          throw new SmokeFailure("thiếu environment hoặc version");
        }
      },
    },
  ];

  if (options.readonly) {
    steps.push({
      name: "GET /api/links?limit=1",
      run: async () => {
        const res = await call(`${base}/api/links?limit=1`);
        expectStatus(res, 200);
        const body = await readJson(res);
        if (!Array.isArray(body.items)) {
          throw new SmokeFailure("thiếu mảng items");
        }
      },
    });
  } else {
    steps.push(
      {
        name: "tạo link",
        run: async () => {
          const res = await call(`${base}/api/links`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ url: target }),
          });
          expectStatus(res, 201);
          const body = await readJson(res);
          if (typeof body.code !== "string" || body.url !== target) {
            throw new SmokeFailure("response thiếu code hoặc url khác URL đã gửi");
          }
          code = body.code;
        },
      },
      {
        name: "GET /r/<code> chuyển hướng 302",
        run: async () => {
          const res = await call(shortPath());
          expectStatus(res, 302);
          const location = res.headers.get("location");
          await discard(res);
          if (location !== target) {
            throw new SmokeFailure(`Location là ${JSON.stringify(location)}, mong đợi ${target}`);
          }
        },
      },
      {
        name: "clicks tăng lên 1",
        run: async () => {
          const res = await call(linkPath());
          expectStatus(res, 200);
          const body = await readJson(res);
          if (body.clicks !== 1) {
            throw new SmokeFailure(`clicks là ${JSON.stringify(body.clicks)}, mong đợi 1`);
          }
        },
      },
      {
        name: "xóa link bằng ADMIN_TOKEN",
        run: async () => {
          const res = await call(linkPath(), {
            method: "DELETE",
            headers: { authorization: `Bearer ${options.adminToken}` },
          });
          await discard(res);
          expectStatus(res, 204);
        },
      },
      {
        name: "GET /r/<code> sau khi xóa trả 404",
        run: async () => {
          const res = await call(shortPath());
          await discard(res);
          expectStatus(res, 404);
        },
      },
    );
  }

  for (const step of steps) {
    try {
      await step.run();
      log(`PASS ${step.name}`);
    } catch (err) {
      const reason = err instanceof SmokeFailure ? err.message : `lỗi kết nối: ${connectionError(err)}`;
      log(`FAIL ${step.name}: ${reason}`);
      return false;
    }
  }
  log(`Smoke test xanh: ${steps.length} bước`);
  return true;
}

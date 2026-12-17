// Gọi api bằng đường dẫn tương đối (/api, /r). Không có biến VITE_* theo môi trường:
// khi dev Vite proxy sang api, khi chạy thật nginx hoặc Gateway chuyển tiếp.

export interface Link {
  code: string;
  url: string;
  shortUrl: string;
  clicks: number;
  createdAt: string;
}

export interface RuntimeConfig {
  environment: string;
  version: string;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function toApiError(res: Response): Promise<ApiError> {
  let message = `Lỗi HTTP ${res.status}`;
  try {
    const body: unknown = await res.json();
    if (typeof body === "object" && body !== null && "message" in body && typeof body.message === "string") {
      message = body.message;
    }
  } catch {
    // body không phải JSON, giữ thông báo mặc định
  }
  return new ApiError(res.status, message);
}

export async function getConfig(): Promise<RuntimeConfig> {
  const res = await fetch("/api/config");
  if (!res.ok) {
    throw await toApiError(res);
  }
  return (await res.json()) as RuntimeConfig;
}

export async function createLink(input: { url: string; code?: string }): Promise<Link> {
  const body = input.code ? { url: input.url, code: input.code } : { url: input.url };
  const res = await fetch("/api/links", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw await toApiError(res);
  }
  return (await res.json()) as Link;
}

export async function listLinks(limit = 20): Promise<Link[]> {
  const res = await fetch(`/api/links?limit=${limit}`);
  if (!res.ok) {
    throw await toApiError(res);
  }
  const body = (await res.json()) as { items: Link[] };
  return body.items;
}

export async function deleteLink(code: string, adminToken: string): Promise<void> {
  const res = await fetch(`/api/links/${encodeURIComponent(code)}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${adminToken}` },
  });
  if (!res.ok) {
    throw await toApiError(res);
  }
}

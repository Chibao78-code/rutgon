import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";

const LINKS = [
  {
    code: "moi-nhat",
    url: "https://example.com/moi",
    shortUrl: "http://localhost:8080/r/moi-nhat",
    clicks: 3,
    createdAt: "2026-12-17T10:00:00.000Z",
  },
  {
    code: "cu-hon",
    url: "https://example.org/cu",
    shortUrl: "http://localhost:8080/r/cu-hon",
    clicks: 0,
    createdAt: "2026-12-16T10:00:00.000Z",
  },
];

type Handler = (init?: RequestInit) => Response | Promise<Response>;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

// fetch giả: chọn response theo "METHOD url". Route không khai báo thì trả 404.
function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const handler = routes[`${init?.method ?? "GET"} ${String(input)}`];
    return handler ? handler(init) : jsonResponse(404, { message: "không có trong mock" });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function errorBody(status: number, message: string) {
  return () => jsonResponse(status, { statusCode: status, error: "Error", message });
}

function submitUrl(url: string, code = "") {
  fireEvent.change(screen.getByLabelText("URL cần rút gọn"), { target: { value: url } });
  if (code !== "") {
    fireEvent.change(screen.getByLabelText("Mã tự chọn (không bắt buộc)"), { target: { value: code } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Rút gọn" }));
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("App", () => {
  it("hiện tên app ở heading", () => {
    mockApi({ "GET /api/links?limit=20": () => jsonResponse(200, { items: [] }) });
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "rutgon" })).toBeTruthy();
  });

  it("bảng hiện đúng các dòng từ GET /api/links", async () => {
    mockApi({ "GET /api/links?limit=20": () => jsonResponse(200, { items: LINKS }) });
    render(<App />);
    const firstRow = (await screen.findByText("moi-nhat")).closest("tr");
    expect(firstRow).not.toBeNull();
    const cells = within(firstRow as HTMLElement);
    expect(cells.getByText("https://example.com/moi")).toBeTruthy();
    expect(cells.getByText("3")).toBeTruthy();
    expect(screen.getByRole("link", { name: "moi-nhat" }).getAttribute("href")).toBe("/r/moi-nhat");
    expect(screen.getAllByRole("row")).toHaveLength(3); // 1 dòng tiêu đề + 2 dòng dữ liệu
  });

  it("tạo thành công thì hiện link ngắn", async () => {
    const created = { ...LINKS[0], code: "abc1234", shortUrl: "http://localhost:8080/r/abc1234" };
    const fetchMock = mockApi({
      "GET /api/links?limit=20": () => jsonResponse(200, { items: [] }),
      "POST /api/links": () => jsonResponse(201, created),
    });
    render(<App />);
    submitUrl("https://example.com/moi", "abc1234");
    expect(await screen.findByText("http://localhost:8080/r/abc1234")).toBeTruthy();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    expect(post?.[1]?.body).toBe(JSON.stringify({ url: "https://example.com/moi", code: "abc1234" }));
  });

  it("nhận 409 thì hiện Mã này đã được dùng", async () => {
    mockApi({
      "GET /api/links?limit=20": () => jsonResponse(200, { items: [] }),
      "POST /api/links": errorBody(409, "Conflict"),
    });
    render(<App />);
    submitUrl("https://example.com", "trung");
    expect(await screen.findByText("Mã này đã được dùng")).toBeTruthy();
  });

  it("nhận 429 thì hiện Bạn tạo quá nhanh, thử lại sau", async () => {
    mockApi({
      "GET /api/links?limit=20": () => jsonResponse(200, { items: [] }),
      "POST /api/links": errorBody(429, "Rate limit exceeded, retry in 1 minute"),
    });
    render(<App />);
    submitUrl("https://example.com");
    expect(await screen.findByText("Bạn tạo quá nhanh, thử lại sau")).toBeTruthy();
  });

  it("nhận 400 thì hiện lý do của server", async () => {
    mockApi({
      "GET /api/links?limit=20": () => jsonResponse(200, { items: [] }),
      "POST /api/links": errorBody(400, "Chỉ nhận URL http hoặc https"),
    });
    render(<App />);
    submitUrl("ftp://example.com");
    expect(await screen.findByText("Chỉ nhận URL http hoặc https")).toBeTruthy();
  });

  it("bấm xóa thì request có header Authorization: Bearer <token>", async () => {
    const fetchMock = mockApi({
      "GET /api/links?limit=20": () => jsonResponse(200, { items: LINKS }),
      "DELETE /api/links/moi-nhat": () => new Response(null, { status: 204 }),
    });
    render(<App />);
    await screen.findByText("moi-nhat");
    fireEvent.change(screen.getByLabelText("Admin token"), { target: { value: "token-quan-tri-0123" } });
    fireEvent.click(screen.getByRole("button", { name: "Xóa moi-nhat" }));
    await vi.waitFor(() => {
      const call = fetchMock.mock.calls.find(([, init]) => init?.method === "DELETE");
      expect(call?.[0]).toBe("/api/links/moi-nhat");
      expect(call?.[1]?.headers).toEqual({ authorization: "Bearer token-quan-tri-0123" });
    });
  });

  it("chưa nhập admin token thì không gửi request xóa", async () => {
    const fetchMock = mockApi({ "GET /api/links?limit=20": () => jsonResponse(200, { items: LINKS }) });
    render(<App />);
    await screen.findByText("moi-nhat");
    fireEvent.click(screen.getByRole("button", { name: "Xóa moi-nhat" }));
    expect(await screen.findByText("Nhập admin token trước khi xóa")).toBeTruthy();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);
  });

  it("admin token không bị ghi vào localStorage", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    mockApi({ "GET /api/links?limit=20": () => jsonResponse(200, { items: LINKS }) });
    render(<App />);
    await screen.findByText("moi-nhat");
    fireEvent.change(screen.getByLabelText("Admin token"), { target: { value: "token-quan-tri-0123" } });
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });
});

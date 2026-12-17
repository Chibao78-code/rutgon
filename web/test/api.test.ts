import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, createLink, deleteLink, getConfig, listLinks } from "../src/api";

const LINK = {
  code: "abc1234",
  url: "https://example.com/",
  shortUrl: "http://localhost:8080/r/abc1234",
  clicks: 0,
  createdAt: "2026-12-17T00:00:00.000Z",
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function stubFetch(response: Response) {
  const fetchMock = vi.fn<typeof fetch>(async () => response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createLink", () => {
  it("gửi POST /api/links dạng JSON và trả link", async () => {
    const fetchMock = stubFetch(jsonResponse(201, LINK));
    await expect(createLink({ url: "https://example.com/", code: "abc1234" })).resolves.toEqual(LINK);
    expect(fetchMock).toHaveBeenCalledWith("/api/links", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "https://example.com/", code: "abc1234" }),
    });
  });

  it("không gửi mã tự chọn khi để trống", async () => {
    const fetchMock = stubFetch(jsonResponse(201, LINK));
    await createLink({ url: "https://example.com/", code: "" });
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(JSON.stringify({ url: "https://example.com/" }));
  });

  it("lỗi HTTP đổi thành ApiError có status và message của server", async () => {
    stubFetch(jsonResponse(409, { statusCode: 409, error: "Conflict", message: "Mã này đã được dùng" }));
    const error = await createLink({ url: "https://example.com/" }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, message: "Mã này đã được dùng" });
  });

  it("lỗi không có body JSON vẫn có status", async () => {
    stubFetch(new Response("Bad Gateway", { status: 502 }));
    await expect(createLink({ url: "https://example.com/" })).rejects.toMatchObject({ status: 502 });
  });
});

describe("getConfig", () => {
  it("gọi GET /api/config và trả environment, version", async () => {
    const fetchMock = stubFetch(jsonResponse(200, { environment: "compose", version: "abc" }));
    await expect(getConfig()).resolves.toEqual({ environment: "compose", version: "abc" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/config");
  });

  it("lỗi HTTP thì ném ApiError", async () => {
    stubFetch(new Response("Bad Gateway", { status: 502 }));
    await expect(getConfig()).rejects.toMatchObject({ status: 502 });
  });
});

describe("listLinks", () => {
  it("gọi GET /api/links?limit=20 và trả items", async () => {
    const fetchMock = stubFetch(jsonResponse(200, { items: [LINK] }));
    await expect(listLinks()).resolves.toEqual([LINK]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/links?limit=20");
  });
});

describe("deleteLink", () => {
  it("gửi DELETE kèm Authorization: Bearer <token>", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));
    await expect(deleteLink("abc1234", "token-quan-tri")).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith("/api/links/abc1234", {
      method: "DELETE",
      headers: { authorization: "Bearer token-quan-tri" },
    });
  });

  it("mã có ký tự đặc biệt được mã hóa trong URL", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));
    await deleteLink("a/b", "token-quan-tri");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/links/a%2Fb");
  });

  it("sai token thì ném ApiError 401", async () => {
    stubFetch(jsonResponse(401, { statusCode: 401, error: "Unauthorized", message: "Thiếu hoặc sai admin token" }));
    await expect(deleteLink("abc1234", "sai")).rejects.toMatchObject({ status: 401 });
  });
});

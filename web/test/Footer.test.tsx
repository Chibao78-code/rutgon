import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { Footer } from "../src/components/Footer";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Footer", () => {
  it("hiện environment và version từ /api/config", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse(200, { environment: "compose", version: "0f8f7e8abc" }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<Footer />);
    expect(await screen.findByText("Môi trường: compose · Phiên bản: 0f8f7e8abc")).toBeTruthy();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/config");
  });

  it("/api/config lỗi thì chân trang không hiện gì", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => Promise.reject(new TypeError("Failed to fetch")));
    vi.stubGlobal("fetch", fetchMock);
    const { container } = render(<Footer />);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });

  it("/api/config lỗi thì trang vẫn chạy", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async (input) =>
        String(input) === "/api/config"
          ? jsonResponse(500, { message: "lỗi" })
          : jsonResponse(200, { items: [] }),
      ),
    );
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "rutgon" })).toBeTruthy();
    expect(await screen.findByText("Chưa có link nào.")).toBeTruthy();
    expect(screen.queryByText(/Phiên bản:/)).toBeNull();
  });
});

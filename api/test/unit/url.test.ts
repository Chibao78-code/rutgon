import { describe, expect, it } from "vitest";
import { validateTargetUrl } from "../../src/links/url.ts";

const BASE = "http://localhost:8080";

describe("validateTargetUrl", () => {
  it("nhận URL https có path và query", () => {
    expect(validateTargetUrl("https://example.com/a?b=1", BASE)).toEqual({
      ok: true,
      url: "https://example.com/a?b=1",
    });
  });

  it("chuẩn hóa URL (thêm dấu / cuối host)", () => {
    expect(validateTargetUrl("https://Example.com", BASE)).toEqual({ ok: true, url: "https://example.com/" });
  });

  it.each([
    ["ftp", "ftp://example.com/file.txt"],
    ["javascript", "javascript:alert(1)"],
    ["không phải URL", "day khong phai url"],
    ["chuỗi rỗng", ""],
    ["dài hơn 2048 ký tự", `https://example.com/${"a".repeat(2048)}`],
    ["có user:pass@", "https://user:pass@example.com/"],
    ["chỉ có user@", "https://user@example.com/"],
    ["trỏ về chính host của PUBLIC_BASE_URL", "http://localhost:8080/r/abc1234"],
    ["trỏ về host của PUBLIC_BASE_URL ở cổng khác", "https://LOCALHOST:3000/"],
  ])("từ chối URL %s", (_name, input) => {
    const result = validateTargetUrl(input, BASE);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).not.toBe("");
    }
  });

  it("nhận URL dài đúng 2048 ký tự", () => {
    const url = `https://example.com/${"a".repeat(2048 - "https://example.com/".length)}`;
    expect(url).toHaveLength(2048);
    expect(validateTargetUrl(url, BASE)).toEqual({ ok: true, url });
  });
});

import { describe, expect, it } from "vitest";
import { generateCode, isValidCustomCode } from "../../src/links/code.ts";

describe("generateCode", () => {
  it("trả đúng 7 ký tự base62", () => {
    const code = generateCode();
    expect(code).toHaveLength(7);
    expect(code).toMatch(/^[0-9A-Za-z]{7}$/);
  });

  it("1000 lần sinh không có ký tự lạ", () => {
    for (let i = 0; i < 1000; i++) {
      expect(generateCode()).toMatch(/^[0-9A-Za-z]{7}$/);
    }
  });
});

describe("isValidCustomCode", () => {
  it.each(["abc", "my-link_1", "A".repeat(32)])("nhận %s", (code) => {
    expect(isValidCustomCode(code)).toBe(true);
  });

  it.each([
    ["ngắn hơn 3 ký tự", "ab"],
    ["dài 33 ký tự", "a".repeat(33)],
    ["có dấu cách", "a b"],
    ["có dấu gạch chéo", "a/b"],
    ["có chữ có dấu", "ả"],
    ["chuỗi rỗng", ""],
  ])("từ chối mã %s", (_name, code) => {
    expect(isValidCustomCode(code)).toBe(false);
  });
});

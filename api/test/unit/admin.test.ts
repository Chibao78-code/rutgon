import { describe, expect, it } from "vitest";
import { isAuthorized } from "../../src/admin.ts";

const TOKEN = "dung-token-dai-hon-16-ky-tu";

describe("isAuthorized", () => {
  it("đúng token thì true", () => {
    expect(isAuthorized(`Bearer ${TOKEN}`, TOKEN)).toBe(true);
  });

  it("sai token thì false", () => {
    expect(isAuthorized("Bearer sai-token-dai-hon-16-ky-tu", TOKEN)).toBe(false);
  });

  it("token có cùng phần đầu nhưng dài hơn thì false", () => {
    expect(isAuthorized(`Bearer ${TOKEN}x`, TOKEN)).toBe(false);
  });

  it("thiếu header thì false", () => {
    expect(isAuthorized(undefined, TOKEN)).toBe(false);
  });

  it.each([
    ["không có chữ Bearer", TOKEN],
    ["dùng Basic", `Basic ${TOKEN}`],
    ["Bearer không kèm token", "Bearer "],
    ["thiếu dấu cách", `Bearer${TOKEN}`],
  ])("sai dạng Bearer (%s) thì false", (_name, header) => {
    expect(isAuthorized(header, TOKEN)).toBe(false);
  });

  it("token rỗng ở cấu hình thì false, kể cả khi header cũng rỗng", () => {
    expect(isAuthorized("Bearer ", "")).toBe(false);
    expect(isAuthorized("Bearer x", "")).toBe(false);
  });
});

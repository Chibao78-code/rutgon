import { describe, expect, it } from "vitest";
import { isPrivateAddress, trustProxy } from "../../src/trust-proxy.ts";

function trustFn(hops: number) {
  const trust = trustProxy(hops);
  if (trust === false) {
    throw new Error(`trustProxy(${hops}) phải trả về hàm`);
  }
  return trust;
}

describe("isPrivateAddress", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.10",
    "169.254.169.254",
    "::1",
    "fd00::1",
    "fc00::abcd",
    "fe80::1",
    // Socket dual-stack báo IPv4 dạng IPv6.
    "::ffff:10.0.0.5",
    "::FFFF:192.168.0.1",
  ])("%s là địa chỉ nội bộ", (address) => {
    expect(isPrivateAddress(address)).toBe(true);
  });

  it.each(["172.32.0.1", "8.8.8.8", "203.0.113.9", "2001:db8::1", "::ffff:8.8.8.8"])(
    "%s là địa chỉ public",
    (address) => {
      expect(isPrivateAddress(address)).toBe(false);
    },
  );

  it.each(["", "khong-phai-ip", "10.0.0.256", "1.2.3"])("chuỗi không phải IP (%j) trả false", (address) => {
    expect(isPrivateAddress(address)).toBe(false);
  });
});

describe("trustProxy", () => {
  it("TRUST_PROXY_HOPS=0: không tin proxy nào", () => {
    expect(trustProxy(0)).toBe(false);
  });

  it("TRUST_PROXY_HOPS=1: chỉ tin hop đầu tiên, và hop đó phải có địa chỉ nội bộ", () => {
    const trust = trustFn(1);
    expect(trust("10.0.0.2", 0)).toBe(true);
    expect(trust("10.0.0.3", 1)).toBe(false);
    expect(trust("203.0.113.9", 0)).toBe(false);
  });

  it("TRUST_PROXY_HOPS=2: tin 2 hop nội bộ, không tin hop thứ 3", () => {
    const trust = trustFn(2);
    expect(trust("10.0.0.2", 0)).toBe(true);
    expect(trust("10.0.0.3", 1)).toBe(true);
    expect(trust("10.0.0.4", 2)).toBe(false);
  });
});

import { BlockList, isIPv4 } from "node:net";

// Dải địa chỉ nội bộ: loopback, link-local, mạng private (IPv4 và IPv6).
// nginx trong compose, Gateway trong Kubernetes và ALB trong VPC đều nằm trong các dải này.
const PRIVATE = new BlockList();
PRIVATE.addSubnet("127.0.0.0", 8, "ipv4");
PRIVATE.addSubnet("10.0.0.0", 8, "ipv4");
PRIVATE.addSubnet("172.16.0.0", 12, "ipv4");
PRIVATE.addSubnet("192.168.0.0", 16, "ipv4");
PRIVATE.addSubnet("169.254.0.0", 16, "ipv4");
PRIVATE.addAddress("::1", "ipv6");
PRIVATE.addSubnet("fc00::", 7, "ipv6");
PRIVATE.addSubnet("fe80::", 10, "ipv6");

export function isPrivateAddress(address: string): boolean {
  // Socket nghe dual-stack có thể báo IPv4 dạng "::ffff:10.0.0.5".
  const plain = address.toLowerCase().startsWith("::ffff:") ? address.slice(7) : address;
  try {
    return PRIVATE.check(plain, isIPv4(plain) ? "ipv4" : "ipv6");
  } catch {
    return false;
  }
}

export type TrustProxy = false | ((address: string, hop: number) => boolean);

// Giá trị cho option trustProxy của Fastify, tính từ TRUST_PROXY_HOPS.
// Fastify 5.12 không nhận số hop (chặn hết), vì chỉ đếm hop thì client gọi thẳng vào api
// tự ghi được X-Forwarded-For. Ở đây tin tối đa `hops` proxy, và mỗi proxy phải có địa chỉ nội bộ.
export function trustProxy(hops: number): TrustProxy {
  if (hops <= 0) {
    return false;
  }
  return (address, hop) => hop < hops && isPrivateAddress(address);
}

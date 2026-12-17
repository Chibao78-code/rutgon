import { createHash, timingSafeEqual } from "node:crypto";

const BEARER = /^Bearer (.+)$/i;

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

// Kiểm tra header "Authorization: Bearer <token>" của route quản trị.
// So sánh SHA-256 của 2 chuỗi bằng timingSafeEqual: thời gian so sánh không phụ thuộc
// vào số ký tự đúng, và 2 buffer luôn cùng độ dài 32 byte.
export function isAuthorized(header: string | undefined, token: string): boolean {
  if (token === "" || header === undefined) {
    return false;
  }
  const given = BEARER.exec(header)?.[1];
  if (given === undefined) {
    return false;
  }
  return timingSafeEqual(sha256(given), sha256(token));
}

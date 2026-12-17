import { randomInt } from "node:crypto";

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const GENERATED_CODE_LENGTH = 7;
const CUSTOM_CODE = /^[A-Za-z0-9_-]{3,32}$/;

// 7 ký tự base62, khoảng 3,5 nghìn tỷ tổ hợp. randomInt dùng nguồn ngẫu nhiên an toàn của crypto.
export function generateCode(): string {
  let code = "";
  for (let i = 0; i < GENERATED_CODE_LENGTH; i++) {
    code += BASE62.charAt(randomInt(BASE62.length));
  }
  return code;
}

// Mã tự chọn: 3 đến 32 ký tự chữ, số, gạch ngang, gạch dưới. Phân biệt hoa thường.
export function isValidCustomCode(code: string): boolean {
  return CUSTOM_CODE.test(code);
}

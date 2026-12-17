export const MAX_URL_LENGTH = 2048;

export type UrlCheck = { ok: true; url: string } | { ok: false; reason: string };

function hostOf(hostname: string): string {
  // "example.com." và "example.com" là cùng một host.
  return hostname.toLowerCase().replace(/\.$/, "");
}

// Kiểm tra URL đích của link ngắn. Chỉ nhận http/https, không có user:pass@,
// không trỏ về chính host của rutgon (tránh vòng lặp chuyển hướng).
export function validateTargetUrl(input: string, publicBaseUrl: string): UrlCheck {
  if (input.length > MAX_URL_LENGTH) {
    return { ok: false, reason: `URL dài quá ${MAX_URL_LENGTH} ký tự` };
  }

  let target: URL;
  try {
    target = new URL(input);
  } catch {
    return { ok: false, reason: "URL không hợp lệ" };
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return { ok: false, reason: "Chỉ nhận URL http hoặc https" };
  }
  if (target.username !== "" || target.password !== "") {
    return { ok: false, reason: "URL không được chứa tên đăng nhập hoặc mật khẩu" };
  }
  if (hostOf(target.hostname) === hostOf(new URL(publicBaseUrl).hostname)) {
    return { ok: false, reason: "URL không được trỏ về chính rutgon" };
  }

  const url = target.toString();
  if (url.length > MAX_URL_LENGTH) {
    return { ok: false, reason: `URL dài quá ${MAX_URL_LENGTH} ký tự` };
  }
  return { ok: true, url };
}

// Healthcheck cho compose: image distroless không có curl, nên dùng Node.js gọi /health.
// Thoát mã 0 khi nhận 200, ngược lại mã 1.
const port = process.env.PORT ?? "3000";

try {
  const res = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(3000) });
  process.exitCode = res.status === 200 ? 0 : 1;
} catch {
  process.exitCode = 1;
}

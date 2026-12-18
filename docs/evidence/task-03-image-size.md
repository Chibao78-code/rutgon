# Bằng chứng Task 3: container và Docker Compose

Ngày: 2026-12-17. Branch `task-03-container` (tách từ `task-02-tinh-nang`). Commit được build và kiểm: `dae1bc6`.

## Kích thước image

`docker image ls` (Docker Desktop 29.10.2, containerd image store):

| Image | Size (`docker image ls`) | `docker image inspect .Size` | Nền |
|---|---|---|---|
| `rutgon-api:local` | 267 MB | 254,4 MB | `gcr.io/distroless/nodejs26-debian13:nonroot` (247 MB) |
| `rutgon-web:local` | 90,5 MB | 86,3 MB | `nginxinc/nginx-unprivileged:stable-alpine` |

Phần lớn image api là image nền distroless có Node.js. Phần của rutgon (bản build và `node_modules` production) khoảng 20 MB.

## Image nền đã kiểm

`docker image inspect` trên đúng digest trong `plan/handoff.md` mục 10.2:

| Image | User | Entrypoint / Cmd | Ghi chú |
|---|---|---|---|
| distroless nodejs26 `nonroot` | `65532` | `["/nodejs/bin/node"]` / `null` | Không có shell |
| nginx-unprivileged `stable-alpine` | `101` | `["/docker-entrypoint.sh"]` / `["nginx","-g","daemon off;"]` | nginx 1.30.6, cổng 8080, `pid /tmp/nginx.pid` |

`/docker-entrypoint.d/20-envsubst-on-templates.sh` của nginx-unprivileged: đọc `/etc/nginx/templates/*.template`, ghi vào `/etc/nginx/conf.d`, chỉ thay biến môi trường đang được đặt (`envsubst "$defined_envs"`). Thư mục `/etc/nginx/conf.d` thuộc user `nginx`, ghi được. File chính `nginx.conf` chỉ `include /etc/nginx/conf.d/*.conf`, nên `headers.inc` không bị nạp ở cấp `http`.

## Unit test và integration test

Chạy trên Windows bằng `npm.cmd`:

```
api lint: exit 0      api typecheck: exit 0
api test:             Test Files 10 passed (10)   Tests 103 passed (103)
api test:integration: Test Files 3 passed (3)     Tests 16 passed (16)
api coverage:         All files | 95.34 | 87.85 | 98.24 | 95.5 |
web lint: exit 0      web typecheck: exit 0
web test:             Test Files 3 passed (3)     Tests 22 passed (22)
```

Test đỏ trước khi viết code: 12 test api đỏ (`Cannot find module '../../src/shutdown.ts'`, `Cannot find module '../../src/smoke/smoke.ts'`, `/api/config` nhận 404), test `getConfig` và `Footer` của web đỏ (`getConfig is not a function`, `Failed to resolve import "../src/components/Footer"`).

Các ca unit test mới: `/ready` trả 503 khi `SELECT 1` lỗi, khi database không trả lời trong 2 giây, khi đang tắt. `/health` vẫn 200 khi database lỗi. Shutdown gọi `app.close()` đúng 1 lần, thoát mã 0, quá thời gian thì mã 1. `/api/config` trả đúng `APP_ENV` và `APP_VERSION`. Smoke test chạy với app thật trên cổng ngẫu nhiên, có ca sai token và ca `API_URL` trỏ nhầm vào web.

## Makefile trên clone mới (container Linux, nối Docker Desktop qua socket)

Container `node:26-trixie-slim` cài thêm `make`, `git`, `docker-cli`, `docker-compose` (Compose 2.26.1 của Debian), `docker-buildx`, và binary container-structure-test v1.22.1 (kiểm SHA-256).

```
HEAD=dae1bc6b072bb4a0bf5c025c2b1c29c27acc4203
== make lint-docker: exit=0 (3s)
== make build: exit=0 (65s)
== make up: exit=0 (16s)
 Container rutgon-postgres-1  Healthy
 Container rutgon-api-1  Healthy
 Container rutgon-web-1  Healthy
== make smoke: exit=0 (0s)
PASS GET /health
PASS GET /ready
PASS GET /api/config
PASS tạo link
PASS GET /r/<code> chuyển hướng 302
PASS clicks tăng lên 1
PASS xóa link bằng ADMIN_TOKEN
PASS GET /r/<code> sau khi xóa trả 404
Smoke test xanh: 8 bước
== make test-image: exit=0 (3s)
Passes:      10   Failures:    0   (rutgon-api:local)
Passes:      6    Failures:    0   (rutgon-web:local)
```

Cổng 8080 và 5432 trên máy đang bị chương trình khác chiếm, nên chạy với `WEB_HOST_PORT=58080` và `POSTGRES_HOST_PORT=55432`.

`docker compose up -d --build --wait` (Compose v5.8.1 trên Windows và 2.26.1 trong container) chấp nhận service `migrate` chạy một lần rồi thoát mã 0, không cần chạy `docker compose run --rm migrate` riêng.

Smoke test chế độ chỉ đọc (`SMOKE_READONLY=true`): 4 bước PASS. Ca âm `API_URL=http://web:8080` (gọi `/health` qua nginx): `FAIL GET /health: body không phải JSON object, bắt đầu bằng "<!doctype html>..."`, mã thoát 1.

## Hadolint và container-structure-test

- Hadolint v2.16.1 (`hadolint/hadolint@sha256:e34c5043...`): không có cảnh báo cho cả 2 Dockerfile. Bước kiểm native module trong `api/Dockerfile` viết bằng `if [ -n "$(find ...)" ]` thay vì `find | grep -q`, vì pipe trong `RUN` bị hadolint báo DL4006 (thiếu `pipefail`).
- container-structure-test v1.22.1: SHA-256 của `container-structure-test-linux-amd64` là `fa35e89512a8978585f76cf41397956d2e3a30c62c2ad3fb857b1597074d14ca`, khớp với digest của asset trong GitHub Releases API (`/repos/GoogleContainerTools/container-structure-test/releases/tags/v1.22.1`). Release không có file `.sha256` riêng cho từng binary, có `checksums.txt`.
- api: user `65532:65532`, cổng 3000, entrypoint `/nodejs/bin/node`, cmd `dist/server.js`, `NODE_ENV=production`. Có `dist/server.js`, `dist/cli/migrate.js`, `dist/healthcheck.js`, `dist/smoke/run.js`, `migrations/0001_create_links.sql`. Không có `node_modules/vitest`, `node_modules/typescript`, `src/`.
- web: user `101`, cổng 8080, có `index.html` và 2 file template, `index.html` không tải script hay style từ domain ngoài.

## Header bảo mật và cache (qua nginx, cổng 58080)

```
$ curl -sI http://127.0.0.1:58080/
HTTP/1.1 200 OK
Server: nginx
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: DENY
Permissions-Policy: camera=(), microphone=(), geolocation=()
Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
Cache-Control: no-cache

$ curl -sI http://127.0.0.1:58080/assets/index-DLJcJDKr.js
HTTP/1.1 200 OK
X-Frame-Options: DENY
Content-Security-Policy: default-src 'self'; ...
Cache-Control: public, max-age=31536000, immutable
```

`server_tokens off` nên header `Server` không có số phiên bản.

## Link ngắn qua nginx và phiên bản đang chạy

```
POST http://127.0.0.1:58080/api/links {"url":"https://example.com/qua-nginx"}
{"code":"okvBrQE","url":"https://example.com/qua-nginx","shortUrl":"http://localhost:8080/r/okvBrQE","clicks":0,...}
$ curl -si http://127.0.0.1:58080/r/okvBrQE
HTTP/1.1 302 Found
location: https://example.com/qua-nginx

$ curl -s http://127.0.0.1:58080/api/config
{"environment":"compose","version":"dae1bc6b072bb4a0bf5c025c2b1c29c27acc4203"}
```

`version` đúng full SHA của commit đã build (Makefile truyền `APP_VERSION=$(git rev-parse HEAD)`). Chân trang web đọc 2 giá trị này.

## Tắt an toàn

```
$ docker compose stop api          (mất 0,8 giây, stop_grace_period là 25 giây)
exit code container api: 0, OOMKilled=false
{"level":30,...,"pid":1,...,"signal":"SIGTERM","msg":"Nhận tín hiệu, đang tắt"}
```

Log khởi động ghi cấu hình đã nạp, không có secret:

```
{"config":{"port":3000,"host":"0.0.0.0","logLevel":"info","database":{"host":"postgres","port":5432,"name":"rutgon"},"publicBaseUrl":"http://localhost:8080","adminToken":"đã đặt","rateLimitMax":30,"trustProxyHops":1,"appEnv":"compose","appVersion":"d21bb8c...","shutdownTimeoutMs":20000},"msg":"Đã nạp cấu hình"}
```

Toàn bộ log của container api: không chứa admin token, không chứa mật khẩu database, không chứa chữ `authorization`.

## Ca âm

| Ca | Kết quả |
|---|---|
| Thiếu biến: `docker compose run --rm --no-deps -e PUBLIC_BASE_URL= api` | In `Cấu hình sai: PUBLIC_BASE_URL (bắt buộc, chưa đặt)`, mã thoát 1 |
| Migration lỗi: sai mật khẩu trong `DATABASE_URL` của `.env.compose`, `docker compose up -d --wait` | `service "migrate" didn't complete successfully: exit 1`. `api` và `web` ở trạng thái `Created`, không chạy: `condition "service_completed_successfully" of service "migrate" not met`. Log migrate: `Migration thất bại: password authentication failed for user "rutgon"`. Đã khôi phục file |
| Database chết: `docker compose stop postgres`, gọi trong container api | `/ready 503 {"status":"database-unavailable"}`, `/health 200`. Chạy lại postgres: `/ready 200 {"status":"ready"}`, không cần restart api |

## `make dev` vẫn chạy qua proxy của Vite

api chạy từ mã nguồn (`node --env-file-if-exists=.env src/server.ts`), Vite ở cổng 5173:

```
GET http://localhost:5173/api/config   {"environment":"local","version":"dev"}
GET http://localhost:3000/ready        {"status":"ready"}
GET http://localhost:5173/r/<code>     HTTP/1.1 302 Found, location: https://example.com/dev
```

## Khác với plan

- `compose.yaml`: cổng web và PostgreSQL chỉ mở trên `127.0.0.1` và đổi được bằng `WEB_HOST_PORT`, `POSTGRES_HOST_PORT` (mặc định 8080 và 5432 như plan). Plan ghi `"8080:8080"` (mở mọi địa chỉ). Lý do: chỉ máy của bạn cần vào bản compose, và trên máy đang có chương trình khác dùng 2 cổng này.
- Healthcheck của api thêm `start_period: 20s` và `start_interval: 1s`, để `up --wait` không phải chờ 10 giây cho lần kiểm đầu tiên.
- `/ready` có thời gian chờ 2 giây cho `SELECT 1`, và pool PostgreSQL có `connectionTimeoutMillis: 5000`, để request không treo khi database không trả lời.
- `.env.compose` tạo từ Task 2 thiếu các biến mới. Ai đã chạy Task 2 thì xóa `.env.compose` để `make env` tạo lại từ file mẫu.

## Kiểm lại sau khi gộp bản sửa của Task 2 (18/12/2026)

Branch này đã gộp 4 bản sửa sau review của Task 2 (merge commit `4e856c6`). Xung đột duy nhất ở `api/src/app.ts`: giữ `healthRoutes` và `/api/config` của Task 3, thêm `app.setErrorHandler(errorHandler)` trước mọi route.

Unit test và build chạy trên Windows bằng `npm.cmd`:

| Kiểm tra | Kết quả |
|---|---|
| api lint, typecheck, build | Mã thoát 0 |
| api unit test | `Test Files 12 passed (12)`, `Tests 135 passed (135)` |
| api integration test | `Test Files 3 passed (3)`, `Tests 17 passed (17)` |
| api coverage | Statements 95,91%, branches 89,47%, functions 98,33%, lines 96,09% |
| web lint, typecheck, test, build | Mã thoát 0, `Tests 22 passed (22)` |

Chạy cả hệ bằng compose: build lại cả 2 image, đặt `APP_VERSION` bằng SHA của merge commit, `WEB_HOST_PORT=58080`, `POSTGRES_HOST_PORT=55432`.

```
docker compose up -d --build --wait                  exit 0 (19 giây), postgres, api, web Healthy
smoke test chế độ ghi                                8 bước PASS
HEAD http://127.0.0.1:58080/r/<code>                 302, location=https://example.com/kiem-tra-head
clicks sau HEAD                                      0
GET  http://127.0.0.1:58080/r/<code>                 302, location=https://example.com/kiem-tra-head
clicks sau GET                                       1
docker compose stop postgres, GET /api/links         HTTP 500 {"statusCode":500,"error":"Internal Server Error","message":"Có lỗi xảy ra, thử lại sau"}
log của api cùng lúc                                 msg "Lỗi không xử lý được", err.message "Connection terminated due to connection timeout: ..."
docker compose start postgres, smoke chỉ đọc         4 bước PASS
GET /api/config                                      {"environment":"compose","version":"4e856c68a1f15552b736114949cfd9e89ebbcb0b"}
```

Link thử đã xóa bằng admin token (204), stack đã dừng bằng `docker compose stop`.

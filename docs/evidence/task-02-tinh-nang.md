# Bằng chứng Task 2: tính năng rút gọn link bằng TDD

Ngày: 2026-12-17. Branch `task-02-tinh-nang` (tách từ `task-01-nen-mong`, vì Task 1 chưa merge vào `main`).

## Môi trường

- Vòng TDD, ca âm và chạy thật: Windows, `npm.cmd`, Node.js v26.15.0, Docker Desktop 29.10.2.
- Kiểm tra bằng `make`: container `node:26-trixie-slim@sha256:d1bc497d...` (cài thêm `make`, `git`), clone mới của branch, socket Docker được mount để Testcontainers dựng PostgreSQL. Biến `TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal` chỉ cần khi chạy test từ bên trong một container trên Docker Desktop.

## Dependency mới

```
npm --prefix api install pg@8.23.1 @fastify/rate-limit@11.3.0
npm --prefix api install -D @types/pg@8.23.1 @testcontainers/postgresql@12.2.3 @vitest/coverage-v8@5.1.2
```

`found 0 vulnerabilities`. npm 11 cảnh báo 3 package có install script chưa được duyệt (`ssh2`, `protobufjs`, `cpu-features`, đều là dependency con của Testcontainers). Script không chạy, integration test vẫn xanh.

## TDD: test đỏ trước

Commit `test: add unit and integration tests for links, config and migrations`, chạy khi chưa có code:

```
$ npm --prefix api run test
 FAIL  test/unit/links-routes.test.ts
Error: Cannot find module '../../src/links/store.ts' imported from .../test/unit/links-routes.test.ts
 FAIL  test/unit/url.test.ts
Error: Cannot find module '../../src/links/url.ts' imported from .../test/unit/url.test.ts
 Test Files  6 failed (6)

$ npm --prefix web run test
 ❯ test/App.test.tsx (9 tests | 8 failed)
     × bảng hiện đúng các dòng từ GET /api/links
     × tạo thành công thì hiện link ngắn
     × nhận 409 thì hiện Mã này đã được dùng
     ...
 FAIL  test/api.test.ts
Error: Failed to resolve import "../src/api" from "test/api.test.ts". Does the file exist?
 Test Files  2 failed (2)
      Tests  8 failed | 1 passed (9)
```

## Code cho xanh

```
$ npm --prefix api run test
 ✓ test/unit/admin.test.ts (9 tests)
 ✓ test/unit/code.test.ts (11 tests)
 ✓ test/unit/config.test.ts (16 tests)
 ✓ test/unit/url.test.ts (12 tests)
 ✓ test/unit/health.test.ts (2 tests)
 ✓ test/unit/links-routes.test.ts (32 tests)
 Test Files  6 passed (6)
      Tests  82 passed (82)

$ npm --prefix web run test
 Test Files  2 passed (2)
      Tests  17 passed (17)
```

Integration test lần đầu đỏ 1 ca do chính test sai: mã `ba` chỉ có 2 ký tự nên bị ràng buộc `CHECK` của bảng `links` chặn (`violates check constraint "links_code_check"`). Đã đổi thành `bon`. Database giữ ràng buộc đúng như thiết kế.

## Integration test: chạy 3 lần liên tiếp

```
run 1: exit=0 Test Files  3 passed (3) | Tests  15 passed (15) (5.5s)
run 2: exit=0 Test Files  3 passed (3) | Tests  15 passed (15) (4.5s)
run 3: exit=0 Test Files  3 passed (3) | Tests  15 passed (15) (4.3s)
```

Lần chạy đầu tiên mất 47,6 giây vì phải kéo image `postgres:18-alpine`.

## Ca âm

| Ca | Kết quả |
|---|---|
| Bỏ `+ 1` trong câu `UPDATE` của `pg-store.ts`, chạy integration test | Mã thoát 1. `× 20 lần resolve song song thì clicks bằng đúng 20` (`expected +0 to be 20`) và `× tạo link, chuyển hướng, đếm click, xóa bằng token` (`expected +0 to be 1`). Đã hoàn tác |
| Đổi chuyển hướng sang 301, chạy unit test | Mã thoát 1. `× có mã thì 302, Location đúng URL gốc và clicks tăng 1` (`expected 301 to be 302`). Đã hoàn tác |
| Không có Docker (`DOCKER_HOST=tcp://127.0.0.1:1`), chạy integration test | Mã thoát 1 sau 1,8 giây: `Error: Could not find a working container runtime strategy`. Không treo |
| Sai mật khẩu trong `DATABASE_URL`, chạy `npm --prefix api run migrate` | Mã thoát 1: `Migration thất bại: password authentication failed for user "rutgon"`. Không in chuỗi kết nối |

## Coverage

```
$ npm --prefix api run coverage
File             | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
All files        |   97.43 |    93.82 |     100 |   97.33 |
  admin.ts       |     100 |      100 |     100 |     100 |
  app.ts         |     100 |      100 |     100 |     100 |
  config.ts      |     100 |      100 |     100 |     100 |
  trust-proxy.ts |   94.11 |       75 |     100 |   93.75 | 21
  code.ts        |     100 |      100 |     100 |     100 |
  routes.ts      |   95.65 |       90 |     100 |   95.45 | 72,81
  store.ts       |     100 |      100 |     100 |     100 |
  url.ts         |   94.11 |    92.85 |     100 |   94.11 | 36
```

Ngưỡng `lines: 80` và lý do ở `api/test/README.md`. Báo cáo HTML ở `api/coverage/index.html` (bị gitignore).

## Chạy thật

PostgreSQL dev bằng compose. Cổng 5432 trên máy đang bị một container PostgreSQL khác chiếm, nên chạy với `POSTGRES_HOST_PORT=55432` (biến mới trong `compose.yaml`, mặc định vẫn là 5432) và đặt `DATABASE_URL` trỏ cổng 55432.

```
$ docker compose up -d --wait postgres
 Container rutgon-postgres-1 Healthy        (6,5 giây)
$ npm --prefix api run migrate
{"msg":"Đã chạy migration: 0001_create_links"}
$ npm --prefix api run migrate              # lần 2
{"msg":"Không có migration mới"}
```

api (`node --env-file-if-exists=.env src/server.ts`) và Vite dev server (cổng 5173, proxy `/api` và `/r` sang api):

```
POST http://localhost:5173/api/links {"url":"https://example.com"}
201 {"code":"2Hxa6xi","url":"https://example.com/","shortUrl":"http://localhost:5173/r/2Hxa6xi","clicks":0,...}
GET  http://localhost:5173/r/2Hxa6xi
302 Location: https://example.com/
GET  http://localhost:3000/api/links/2Hxa6xi
200 {...,"clicks":1,...}
GET  http://localhost:5173/
200 (index.html có <div id="root">)
DELETE /api/links/2Hxa6xi  không token: 401, sai token: 401, đúng token: 204
GET  /r/2Hxa6xi sau khi xóa: 404
```

Rate limit: 31 lần `POST /api/links` liên tiếp, `RATE_LIMIT_MAX` mặc định 30. Kết quả `201 x29, 429 x2`, lần thứ 31 nhận 429. Có 29 chứ không phải 30 lần 201 vì 1 lần trong cửa sổ 1 phút đó đã dùng cho `POST` qua Vite ở trên (cùng IP 127.0.0.1).

Log của api (81 dòng JSON): không chứa chữ `authorization`, không chứa admin token, không chứa mật khẩu database. stderr trống.

## Kiểm tra bằng Makefile trên clone mới (Linux)

```
$ make install
added 299 packages, and audited 300 packages in 9s
found 0 vulnerabilities
added 211 packages, and audited 212 packages in 5s
found 0 vulnerabilities
== make lint: exit=0 (4s)
== make typecheck: exit=0 (4s)
== make test: exit=0 (3s)
 Test Files  6 passed (6)      Tests  82 passed (82)     (api)
 Test Files  2 passed (2)      Tests  17 passed (17)     (web)
== make test-integration: exit=0 (7s)
 Test Files  3 passed (3)      Tests  15 passed (15)
== make coverage: exit=0 (2s)
All files        |   97.43 |    93.82 |     100 |   97.33 |
```

`make help` liệt kê thêm `env`, `db-up`, `db-down`, `migrate`, `dev`, `test-integration`, `coverage`.

## Khác với plan (cần bạn xác nhận)

1. **`TRUST_PROXY_HOPS` không truyền thẳng số vào `trustProxy` của Fastify.** Plan (handoff mục 10.4) ghi "Fastify `trustProxy` nhận số hop từ `TRUST_PROXY_HOPS`". Fastify 5.12.10 đã bỏ cách này:
   - `api/node_modules/fastify/docs/Reference/Server.md`, mục `trustProxy`: "`number`: Hop-count-only trust is disabled because it cannot validate the immediate peer and lets direct clients spoof `X-Forwarded-*` values."
   - `api/node_modules/fastify/lib/request.js`, hàm `getTrustProxyFn`: với số thì trả hàm luôn `false`, nên header `X-Forwarded-For` bị bỏ qua hoàn toàn.
   - Cách đã làm (`api/src/trust-proxy.ts`): vẫn đọc `TRUST_PROXY_HOPS`, nhưng truyền cho Fastify một hàm tin tối đa N proxy, và mỗi proxy phải có địa chỉ nội bộ (loopback, 10/8, 172.16/12, 192.168/16, link-local, IPv6 ULA). nginx trong compose, Envoy Gateway trên kind và ALB trong VPC đều có địa chỉ nội bộ. Test: kết nối đến từ IP public (`203.0.113.9`) thì header bị bỏ qua.
   - Phương án khác: (a) đổi biến thành danh sách CIDR tin cậy (ví dụ `TRUST_PROXY=10.0.0.0/8`), chặt hơn nhưng phải đổi đặc tả và các task sau; (b) giữ như hiện tại. Đề xuất: giữ như hiện tại, vì tên biến và giá trị trong plan (0 khi không có proxy, 1 cho compose và Kubernetes) không đổi.
2. **Thêm biến `POSTGRES_HOST_PORT` vào `compose.yaml`** (mặc định 5432) để chạy được khi cổng 5432 đã có chương trình khác dùng. Không ảnh hưởng Task 3, vì trong mạng compose api gọi `postgres:5432`.

## Sửa lỗi sau review (18/12/2026)

Review code Task 1 và Task 2 không có lỗi Blocker hay Major, có 4 lỗi Minor. Cả 4 sửa trên branch này, test viết trước.

| # | Lỗi | Test mới | Bằng chứng test bắt được lỗi | Cách sửa |
|---|---|---|---|---|
| 1 | `HEAD /r/:code` cũng tăng `clicks`. Fastify tự sinh route HEAD từ route GET, dùng chung handler | `links-routes.test.ts` > `HEAD /r/:code` (2 test) | Trước khi sửa: `expected 1 to be +0` | `routes.ts`: GET có `exposeHeadRoute: false`. Route HEAD riêng dùng `store.get()`, trả 302 nhưng không đếm click |
| 2 | Lỗi 5xx trả nguyên `message` và `code` của pg cho client | `error-handler.test.ts` (5 test) | Trước khi sửa, body là `{"code":"ECONNREFUSED","error":"Internal Server Error","message":"connect ECONNREFUSED 10.0.0.5:5432","statusCode":500}` | `error-handler.ts`, gắn bằng `app.setErrorHandler`. Lỗi từ 500 trở lên: ghi log đầy đủ, client nhận `{"statusCode":500,"error":"Internal Server Error","message":"Có lỗi xảy ra, thử lại sau"}`. Lỗi 4xx đi tiếp vào error handler mặc định, nên thông báo 400 của schema và header `retry-after` của 429 giữ nguyên (có test) |
| 3 | Test rollback migration không phân biệt runner có transaction hay không, vì lỗi cú pháp chặn cả file ngay lúc parse | `migrate.test.ts` > `ghi schema_migrations lỗi thì rollback cả SQL của file` | Cố ý bỏ `BEGIN`, `COMMIT`, `ROLLBACK` trong `migrate.ts`: test mới đỏ, test lỗi cú pháp cũ vẫn xanh | Chỉ thêm test, code đã đúng |
| 4 | Thiếu test chống giả `X-Forwarded-For`, `isPrivateAddress` chưa có test riêng | `links-routes.test.ts` > `bỏ qua giá trị client tự ghi ở bên trái X-Forwarded-For`, `trust-proxy.test.ts` (24 test) | Cố ý đổi hàm trust thành "hop đầu nội bộ thì tin cả chuỗi": chỉ test mới đỏ, các test proxy cũ vẫn xanh | Chỉ thêm test, code đã đúng |

Commit: `6f45ec4` (test đỏ), `0634626` (sửa), `fdb7251` (test khóa hành vi của migration và proxy).

Thêm một lần cố ý cài lỗi không làm test đỏ: bỏ đoạn xử lý tiền tố `::ffff:` trong `isPrivateAddress`. Lý do: `BlockList` của Node.js v26.15.0 tự khớp địa chỉ IPv4-mapped với dải IPv4. Chạy thử: `::ffff:10.0.0.5 -> true`, `::FFFF:192.168.0.1 -> true`, `::ffff:8.8.8.8 -> false`. Đoạn code đó thừa nhưng vô hại, giữ lại.

Hành vi mới chưa có trong plan: `HEAD /r/:code` trả 302 như GET nhưng không tăng `clicks`. Cần thêm vào handoff mục 10.4.

Kết quả sau khi sửa (Windows, `npm.cmd`, Node.js v26.15.0, Docker Desktop 29.10.2):

| Kiểm tra | Kết quả |
|---|---|
| api lint, typecheck, build | Mã thoát 0 |
| api unit test | `Test Files 8 passed (8)`, `Tests 114 passed (114)` (trước là 82) |
| api integration test, chạy 3 lần liền | Cả 3 lần `Test Files 3 passed (3)`, `Tests 16 passed (16)` (trước là 15) |
| api coverage | Statements 98,24%, branches 95,69%, functions 100%, lines 98,18% (trước: lines 97,33%, branches 93,82%) |
| web lint, typecheck, test, build | Mã thoát 0, `Tests 17 passed (17)` |

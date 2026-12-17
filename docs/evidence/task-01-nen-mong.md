# Bằng chứng Task 1: nền móng repo

Ngày: 2026-12-17.

## Môi trường lúc làm

- Windows, PowerShell 5.1, Docker Desktop 29.10.2, Git for Windows 2.56.1, Node.js v26.15.0, npm 11.21.3.
- WSL2 đã có distro `Ubuntu-24.04`, nhưng trong đó chưa có `make`, `node` và `npm` bản Linux. Vì vậy:
  - Vòng TDD (test đỏ, test xanh, ca âm) chạy bằng `npm.cmd` trên Windows.
  - Các lệnh `make` chạy trong container Linux dùng đúng image Node.js 26 đã pin (`node:26-trixie-slim@sha256:d1bc497d...`), cài thêm `make`, `git` (và `docker-cli` cho `check-tools`), trên một bản clone mới của branch.
- Danh tính commit đặt ở cấp repo: `Chibao78-code`, email noreply của GitHub.

## Cài dependency

Phiên bản lấy từ `plan/handoff.md` mục 10.2, cài bằng `npm install` với `save-exact=true` (file `.npmrc`):

```
npm --prefix api install fastify@5.12.10
npm --prefix api install -D typescript@6.0.3 @types/node@26.6.12 vitest@5.1.2 eslint@10.17.0 @eslint/js@10.0.1 typescript-eslint@8.76.0
npm --prefix web install react@19.3.1 react-dom@19.3.1
npm --prefix web install -D vite@8.4.4 @vitejs/plugin-react@6.3.1 typescript@6.0.3 @types/react@19.3.4 @types/react-dom@19.3.0 vitest@5.1.2 jsdom@31.3.0 @testing-library/react@16.3.3 @testing-library/dom@10.4.2 eslint@10.17.0 @eslint/js@10.0.1 typescript-eslint@8.76.0 eslint-plugin-react-hooks@7.1.1
```

Kết quả: `found 0 vulnerabilities` cho cả 2 package. `package.json` ghi đúng số phiên bản, không có `^`.

TypeScript 6.0.3 không đòi thêm `allowImportingTsExtensions`: với `rewriteRelativeImportExtensions: true`, `tsc --noEmit` nhận import `./app.ts`, và `tsc -p tsconfig.build.json` đổi thành `./app.js` trong `dist/server.js`.

## TDD: test đỏ trước

Commit `test: scaffold api and web packages with failing first tests`: `buildApp()` chỉ trả `Fastify()`, `App` trả `null`.

```
$ npm --prefix api run test
 ❯ test/unit/health.test.ts (2 tests | 1 failed)
     × trả 200 và status ok
     ✓ route không tồn tại trả 404
 FAIL  test/unit/health.test.ts > GET /health > trả 200 và status ok
AssertionError: expected 404 to be 200 // Object.is equality
 Test Files  1 failed (1)
      Tests  1 failed | 1 passed (2)

$ npm --prefix web run test
 FAIL  test/App.test.tsx > App > hiện tên app ở heading
TestingLibraryElementError: Unable to find an accessible element with the role "heading" and name "rutgon"
 Test Files  1 failed (1)
      Tests  1 failed (1)
```

## TDD: code cho xanh

Commit `feat: add GET /health liveness route and web heading`.

```
$ npm --prefix api run test
 ✓ test/unit/health.test.ts (2 tests) 140ms
 Test Files  1 passed (1)
      Tests  2 passed (2)

$ npm --prefix web run test
 ✓ test/App.test.tsx (1 test) 86ms
 Test Files  1 passed (1)
      Tests  1 passed (1)
```

Chạy thật: `node src/server.ts` (Node.js chạy thẳng TypeScript, stderr trống), gọi `GET http://127.0.0.1:3000/health` nhận `200 {"status":"ok"}`.

## Ca âm

| Ca | Kết quả |
|---|---|
| Thêm `const unusedValue = 1;` vào `api/src/app.ts`, chạy lint | Mã thoát 1: `'unusedValue' is assigned a value but never used  @typescript-eslint/no-unused-vars`. Đã hoàn tác |
| Thêm `export const wrongType: number = "abc";`, chạy typecheck | Mã thoát 2: `error TS2322: Type 'string' is not assignable to type 'number'`. Đã hoàn tác |
| `env PATH=/usr/bin:/bin bash scripts/check-tools.sh` | Báo `node THIẾU`, `npm THIẾU`, dòng cuối `Thiếu công cụ bắt buộc hoặc sai phiên bản.`, mã thoát 1 |

## Clone mới, chạy bằng Makefile (container Linux)

Clone branch `task-01-nen-mong` vào `/work` trong container rồi chạy:

```
$ make help
  help               Liệt kê các lệnh
  check-tools        Kiểm tra công cụ đã cài đủ
  install            Cài dependency của api và web đúng theo lockfile (npm ci)
  lint               ESLint cho api và web
  typecheck          Kiểm tra kiểu TypeScript cho api và web
  test               Unit test cho api và web

$ make install
make install took 45s
added 174 packages, and audited 175 packages in 32s
added 211 packages, and audited 212 packages in 13s

$ make lint typecheck test
 Test Files  1 passed (1)
      Tests  2 passed (2)
 Test Files  1 passed (1)
      Tests  1 passed (1)
make lint typecheck test exit=0
```

`npm ci` trên Linux chạy được với `package-lock.json` tạo trên Windows, nên lockfile đã có đủ package tùy chọn cho Linux (binary native của Vite).

Thời gian `make install`: 45 giây trong container (thư mục clone nằm trong container). Trên Windows, `npm install` lần đầu mất khoảng 115 giây cho api và 40 giây cho web. Chưa đo trên `/mnt/c` trong WSL2 vì WSL chưa có Node.js.

`make check-tools` (container có thêm `docker-cli`, nối vào Docker Desktop qua socket):

```
Bắt buộc:
  git        git version 2.47.3
  make       GNU Make 4.4.1
  node       v26.15.0
  npm        11.21.3
  docker     Docker version 26.1.5+dfsg1, build a72d7cd
Cho các task sau:
  kind       chưa có (cần ở task sau), cài theo https://kind.sigs.k8s.io/docs/user/quick-start/
  ...
Kiểm tra thêm:
  node major 26 khớp .nvmrc
  Docker daemon đang chạy
exit=0
```

## Xuống dòng và email commit

- `git ls-files --eol | grep 'i/crlf'`: không có dòng nào.
- `git log --format='%ae' | sort -u`: chỉ có `193848033+Chibao78-code@users.noreply.github.com`.

## Quét secret

```bash
docker run --rm -v "$PWD:/repo:ro" \
  ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f \
  git /repo --redact -v
```

Lần đầu (1 commit): `no leaks found`. Lần sau khi đã có khung api và web: `7 commits scanned`, `no leaks found`, mã thoát 0.

## ShellCheck cho `scripts/check-tools.sh`

ShellCheck v0.12.0 (`koalaman/shellcheck:v0.12.0@sha256:58f379f5dc85dd049c9795f66706745f7cf9c8638f5149f4a5b87c0d42de4149`):

- Lần đầu báo `SC2337` (dùng `grep -q` sau pipe khi bật `pipefail`). Đã sửa bằng `grep -q ... <<<"$(...)"`.
- Lần hai: không có cảnh báo, mã thoát 0.

## Còn thiếu (cần bạn làm)

- Tạo repo `Chibao78-code/rutgon` trên GitHub, push `main` và branch, bật Secret scanning, Push protection, Dependabot, đặt quyền `GITHUB_TOKEN` chỉ đọc, tạo ruleset `main`. Sau đó chụp ảnh trang Rulesets và Code security.
- Cài `make` và Node.js 26 trong WSL2 Ubuntu (00-chuan-bi mục 3), rồi chạy `make check-tools` trên máy của bạn.

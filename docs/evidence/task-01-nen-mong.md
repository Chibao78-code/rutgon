# Bằng chứng Task 1: nền móng repo

Ngày: 2026-12-17.

## Môi trường lúc làm

- Windows, PowerShell 5.1, Docker Desktop 29.10.2, Git for Windows 2.56.1, Node.js v26.15.0.
- WSL2 chưa có distro Ubuntu (chỉ có `docker-desktop`), nên chưa chạy được `make` và bash trên máy. Các kiểm tra Makefile và script dưới đây chạy trong container Linux.
- Danh tính commit đặt ở cấp repo: `Chibao78-code`, email noreply của GitHub.

## Quét secret

Lệnh:

```bash
docker run --rm -v "$PWD:/repo:ro" \
  ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f \
  git /repo --redact -v
```

Kết quả: `1 commits scanned`, `no leaks found`, mã thoát 0. Quét thêm thư mục làm việc (`dir /repo`): `no leaks found`.

## Script kiểm tra công cụ

ShellCheck v0.12.0 (`koalaman/shellcheck:v0.12.0@sha256:58f379f5dc85dd049c9795f66706745f7cf9c8638f5149f4a5b87c0d42de4149`):

- Lần đầu báo `SC2337` (dùng `grep -q` sau pipe khi bật `pipefail` có thể cho mã thoát sai). Đã sửa bằng `grep -q ... <<<"$(...)"`.
- Lần hai: không có cảnh báo, mã thoát 0.

Ca âm (chạy trong `alpine:3.23` chỉ cài `make` và `bash`, không có git, node, npm, docker):

```
Bắt buộc:
  git        THIẾU, cài theo https://git-scm.com/downloads/linux
  make       GNU Make 4.4.1
  node       THIẾU, cài theo https://github.com/nvm-sh/nvm
  npm        THIẾU, cài theo https://github.com/nvm-sh/nvm
  docker     THIẾU, cài theo https://docs.docker.com/desktop/features/wsl/
Cho các task sau:
  kind       chưa có (cần ở task sau), cài theo https://kind.sigs.k8s.io/docs/user/quick-start/
  ...
Thiếu công cụ bắt buộc hoặc sai phiên bản.
check-tools-exit=1
```

Ca dương (`make check-tools` trả mã 0): chưa chạy, chờ cài Ubuntu-24.04 cho WSL2.

## Makefile

`make help` (trong container Linux):

```
  help               Liệt kê các lệnh
  check-tools        Kiểm tra công cụ đã cài đủ
  install            Cài dependency của api và web đúng theo lockfile (npm ci)
  lint               ESLint cho api và web
  typecheck          Kiểm tra kiểu TypeScript cho api và web
  test               Unit test cho api và web
```

`make -n install lint typecheck test` in đúng 8 lệnh `npm --prefix api|web ...`.

## Còn thiếu

- Output test đỏ rồi xanh của `GET /health` (chờ cài dependency).
- Thời gian chạy `make install`.
- Ảnh trang Rulesets và Code security sau khi tạo repo trên GitHub.

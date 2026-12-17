# ADR-0001: Viết app rút gọn link rutgon bằng TypeScript, Fastify, PostgreSQL và React

- **Trạng thái:** Đã chấp nhận
- **Ngày:** 2026-12-17
- **Task liên quan:** plan/task-01-tao-repo-nen-mong.md

## Bối cảnh

Đây là dự án cá nhân để học DevOps và đưa vào CV. Phần chính là pipeline: CI/CD, container, Kubernetes, GitOps, Terraform, monitoring. App vì vậy phải nhỏ, nhưng đủ thật để pipeline có việc thật để làm: có database, migration, secret, rate limit và metric.

Ràng buộc:
- Khoảng 2 tuần cho Mốc 1 (CI/CD chạy trọn vòng trên máy).
- Máy Windows 16 GB RAM, Docker Desktop, WSL2. AWS có $200 credit.
- Người làm đã quen TypeScript, React và Node.js, chưa quen Go hay Python.

Ban đầu kế hoạch dùng lại app Splitly của nhóm bootcamp. Sau đó quyết định viết app mới, không liên quan tới Splitly, để repo hoàn toàn là sản phẩm cá nhân.

## Quyết định

- App rút gọn link `rutgon`: tạo link (mã tự sinh hoặc tự chọn), chuyển hướng 302 tại `/r/<mã>` và đếm click, xem danh sách, xóa link bằng admin token.
- api: TypeScript trên Node.js 26 LTS, Fastify, PostgreSQL qua thư viện `pg`, migration bằng file SQL.
- web: React + Vite, một trang.
- Test: Vitest. Integration test chạy với PostgreSQL thật qua Testcontainers.
- `api/` và `web/` là 2 package npm riêng. Makefile ở gốc là giao diện lệnh chung cho người và CI.

## Hệ quả

- **Tốt:**
  - Viết nhanh vì đã quen stack, dồn thời gian cho phần DevOps.
  - App có đủ thành phần để học: migration, readiness theo database, secret, rate limit sau proxy, metric.
  - Rút gọn link là bài system design hay gặp khi phỏng vấn.
- **Đánh đổi:**
  - Không có câu chuyện "nhận code cũ rồi đưa lên pipeline".
  - Phải tự viết test, migration runner nhỏ và trang web.
  - PostgreSQL trên Kubernetes cần operator (CloudNativePG), thêm một thành phần phải học.
- **Việc tiếp theo:** Task 2 (tính năng theo TDD với PostgreSQL thật), Task 3 (container và compose).

## Phương án đã cân nhắc

| Phương án | Ưu điểm | Nhược điểm | Lý do không chọn |
|---|---|---|---|
| Dùng lại Splitly | App thật, đã có code | Code của nhóm, cần xin phép. Chưa có test | Muốn app mới, là sản phẩm cá nhân |
| App theo dõi uptime | Có job nền và gửi cảnh báo | Nhiều thành phần: scheduler, worker, kênh thông báo | Quá lớn cho 2 tuần |
| Chỉ có API, không có web | Ít việc nhất | Không có luồng web qua Gateway, nginx, CSP | Thiếu phần web để học |
| Go | Image nhỏ, phổ biến trong công cụ DevOps | Phải học ngôn ngữ mới cùng lúc với DevOps | Làm chậm Mốc 1 |
| Python FastAPI | Gọn, phổ biến | Ít kinh nghiệm Python | Không tận dụng kinh nghiệm TypeScript |
| MongoDB | Đã quen | Dữ liệu ở đây có cấu trúc rõ, migration schema ít tường minh | Muốn học migration SQL và PostgreSQL |
| Express | Đã quen, phổ biến | Không có sẵn kiểm tra schema và log JSON | Fastify có `inject()` cho test, JSON Schema, log pino |

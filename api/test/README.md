# Test của api

| Loại | Thư mục | Lệnh | Cần gì |
|---|---|---|---|
| Unit test | `test/unit/` | `make test` (`npm --prefix api run test`) | Chỉ cần Node.js. Route chạy bằng `app.inject()` với `MemoryStore` trong `test/support/` |
| Integration test | `test/integration/` | `make test-integration` | Docker. Testcontainers dựng PostgreSQL thật, mỗi file test dùng một database riêng |
| Coverage | `test/unit/` | `make coverage` | Báo cáo HTML ở `api/coverage/index.html` |

## Ngưỡng coverage: `lines: 80`

Đặt trong `api/vitest.config.ts`, đo bằng provider `v8` trên unit test.

- **Vì sao 80:** code của api viết mới theo TDD, nên mỗi hàm đều có test trước khi có code. Lúc đặt ngưỡng (Task 2), coverage thật khoảng 97% dòng. Ngưỡng 80 chừa chỗ cho nhánh xử lý lỗi hiếm gặp, nhưng vẫn chặn được PR thêm cả một file không có test.
- **Ngưỡng là tín hiệu, không phải mục tiêu.** Không viết test chỉ để tăng số. Coverage tụt thì xem phần code nào chưa được test, rồi quyết định có cần test không.
- **File không tính vào coverage của unit test:**
  - `src/server.ts`, `src/cli/**`: điểm khởi động process (đọc biến môi trường, mở cổng, gọi `process.exit`).
  - `src/migrate.ts`, `src/links/pg-store.ts`: chỉ có nghĩa khi chạy với PostgreSQL thật. Integration test kiểm các file này (`migrate.test.ts`, `pg-store.test.ts`, `api.test.ts`).
- Không hạ ngưỡng để CI xanh. Muốn đổi ngưỡng thì mở PR riêng, ghi lý do.

<!--
Xóa các dòng hướng dẫn trong dấu <...> trước khi mở PR.
-->

## Tóm tắt

<PR này làm gì và vì sao, 2-3 câu.>

## Task liên quan

- Plan: <tên file plan/task-NN-....md>
- Bước trong task: <ví dụ: Bước 3 và 4>

## Thay đổi chính

- <file hoặc nhóm file>: <thay đổi gì>
- <...>

## Cách kiểm thử

```bash
# Lệnh đã chạy, ví dụ:
make lint typecheck test
```

- Kết quả mong đợi: <...>
- Ca âm đã thử (cố ý làm sai thì phải đỏ): <...>

## Bằng chứng

- Link run GitHub Actions: <...>
- Ảnh chụp hoặc output (đã che secret): <đường dẫn trong docs/evidence/>

## Checklist

- [ ] Test và các check CI đều xanh
- [ ] Tài liệu đã cập nhật (README, ADR hoặc runbook nếu cần)
- [ ] Không có secret, token hay thông tin cá nhân trong code, log hoặc ảnh
- [ ] Phiên bản mới thêm vào (action, image, chart, package) đã được pin
- [ ] Đã đối chiếu Definition of Done của task (nếu PR này hoàn thành task)

# Tài liệu dự án TourPay

Phiên bản hiện hành: **1.2**, cập nhật ngày **27/11/2026**.

- [Bản Markdown để đọc, tìm kiếm và chỉnh sửa](TourPay_Tong_hop_du_an_va_yeu_cau.md)
- [Bản PDF v1.2 để xem và chia sẻ - 23 trang](TourPay_Tong_hop_du_an_va_yeu_cau_v1_2.pdf)

Phiên bản 1.2 cập nhật kiến trúc theo lựa chọn của chủ dự án: một FE Next.js + TypeScript/PWA responsive cho desktop và mobile; BE NestJS REST API riêng; PostgreSQL + Prisma; S3-compatible storage; Rust/Soroban và Stellar SDK; Tailwind CSS, TanStack Query, Docker và Docker Compose. Redis/BullMQ, worker riêng, CI/CD và giám sát nâng cao bổ sung khi cần.

Tám nhóm yêu cầu, các quy tắc phê duyệt/giữ tiền, QR/quyết toán và 30 tình huống kiểm thử dự kiến tiếp tục có hiệu lực. Đây là tài liệu yêu cầu và kiến trúc; chưa khởi tạo mã nguồn ứng dụng hay triển khai blockchain. Các tiêu chí kiểm thử chưa phải kết quả kiểm thử đã chạy.

Trong PDF:

- Trang 11-12: quyết định kỹ thuật đã thống nhất, đã cập nhật backend NestJS.
- Trang 13-16: quy tắc chi tiết và kiểm thử bổ sung.
- Trang 17: cấu hình triển khai và lịch sử phiên bản.
- Trang 18-19: cấu trúc thư mục và trách nhiệm từng phần.
- Trang 20-21: stack công nghệ, luồng giao dịch và phân chia lưu trữ.
- Trang 22: ba giai đoạn triển khai.

Các bản PDF trước được giữ để đối chiếu:

- `TourPay_Tong_hop_du_an_va_yeu_cau.pdf`: bản 1.0.
- `TourPay_Tong_hop_du_an_va_yeu_cau_v1_1.pdf`: bản 1.1, đã được thay thế bởi 1.2. Phần API nghiệp vụ Next.js Route Handlers trong bản này đã đổi thành NestJS API riêng.

Dùng liên kết phiên bản 1.2 ở đầu trang để tra cứu yêu cầu hiện hành.

## Kế hoạch coding

- [Kế hoạch coding TourPay chi tiết theo giai đoạn](superpowers/plans/2026-11-27-tourpay-implementation.md)

Kế hoạch có 10 mốc coding trong ba giai đoạn lớn và 22 đầu việc, bao gồm file dự kiến, interface liên kết, bước thực hiện, lệnh kiểm chứng và tiêu chí bàn giao. T01-T30 được ánh xạ tới task sở hữu logic. Hiện mới lập kế hoạch; chưa khởi tạo hoặc chạy mã ứng dụng theo kế hoạch này.

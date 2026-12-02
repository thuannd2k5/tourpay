# Tài liệu dự án TourPay

Phiên bản hiện hành: **1.3**, cập nhật ngày **27/11/2026**.

- [Bản Markdown để đọc, tìm kiếm và chỉnh sửa](TourPay_Tong_hop_du_an_va_yeu_cau.md)
- [Bản PDF v1.3 để xem và chia sẻ - 23 trang](TourPay_Tong_hop_du_an_va_yeu_cau_v1_3.pdf)

**Nguồn thiết kế duy nhất:** [TourPay Mobile - Quỹ du lịch + QR Demo](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478). Áp dụng bản này cho desktop, mobile và PWA; desktop điều chỉnh bố cục responsive từ cùng hệ thống giao diện. Không dùng bản Figma web cũ để coding hoặc kiểm kê màn hình. Quyết định này được cập nhật trong tài liệu v1.3 và kế hoạch coding.

Phiên bản 1.2 cập nhật kiến trúc theo lựa chọn của chủ dự án: một FE Next.js + TypeScript/PWA responsive cho desktop và mobile; BE NestJS REST API riêng; PostgreSQL + Prisma; S3-compatible storage; Rust/Soroban và Stellar SDK; Tailwind CSS, TanStack Query, Docker và Docker Compose. Redis/BullMQ, worker riêng, CI/CD và giám sát nâng cao bổ sung khi cần.

Tám nhóm yêu cầu, các quy tắc phê duyệt/giữ tiền, QR/quyết toán và 30 tình huống kiểm thử dự kiến tiếp tục có hiệu lực. Bản tổng hợp v1.3 là baseline yêu cầu và kiến trúc; tiến độ lập trình hiện tại theo các biên bản mốc bên dưới. T01-T30 là tiêu chí cho chức năng tương lai, chưa phải kết quả kiểm thử blockchain đã chạy.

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
- `TourPay_Tong_hop_du_an_va_yeu_cau_v1_2.pdf`: bản 1.2, đã được thay thế bởi 1.3; quyết định chỉ dùng Figma Mobile cho toàn bộ giao diện được ghi ở 1.3.

Dùng liên kết phiên bản 1.3 ở đầu trang để tra cứu yêu cầu hiện hành.

## Kế hoạch coding

- [Kế hoạch coding TourPay chi tiết theo giai đoạn](superpowers/plans/2026-11-27-tourpay-implementation.md)

Kế hoạch có 10 mốc coding trong ba giai đoạn lớn và 22 đầu việc, bao gồm file dự kiến, interface liên kết, bước thực hiện, lệnh kiểm chứng và tiêu chí bàn giao. T01-T30 được ánh xạ tới task sở hữu logic. **Mốc 1–6 đã được chủ dự án nghiệm thu; Mốc 5 gồm hóa đơn, hoàn ứng và xem/tải chứng từ trên trình duyệt/điện thoại, xác nhận ngày 29/11/2026; Mốc 6 gồm QR và bản sửa bỏ lượt ký, xác nhận ngày 30/11/2026.**

Quy trình thực hiện: sau mỗi mốc, báo cáo thay đổi và kết quả tự kiểm tra, hướng dẫn chủ dự án chạy thử, rồi chờ nghiệm thu. Nếu có lỗi thì sửa và kiểm tra lại trong mốc đó. Chỉ qua mốc tiếp theo khi chủ dự án xác nhận chạy tốt và yêu cầu chuyển mốc; chi tiết nằm ở đầu file kế hoạch.

## Triển khai và nghiệm thu

- [Hướng dẫn cài/chạy dự án](../README.md)
- [Môi trường và phiên bản công cụ](development.md)
- [Mốc 1: đã làm, đã kiểm tra và hướng dẫn bạn chạy thử](milestones/01-foundation.md)
- [Mốc 2: ví, DEMOUSD và giao dịch Testnet](milestones/02-wallet-testnet.md)
- [Mốc 3: phiên ví, chuyến đi, quỹ và góp tiền — đã nghiệm thu](milestones/03-trips-funds.md)
- [Mốc 4: yêu cầu chi, hai lượt duyệt và thanh toán — đã nghiệm thu](milestones/04-requests-payments.md)
- [Ảnh giao diện yêu cầu/biên nhận desktop và mobile](design/04-requests-payments-figma-review.md)
- [Đối chiếu giao diện ví Mốc 2 với Figma và ảnh desktop/mobile](design/02-wallet-figma-review.md)
- [Adapter ví và giới hạn tích hợp](wallet-integration.md)
- [Tạo môi trường và cấp token Testnet](runbooks/testnet-setup.md)
- [Kiểm chứng iPhone, WalletConnect và yêu cầu HTTPS](runbooks/iphone-wallet.md)

- [Mốc 5: hóa đơn và hoàn ứng — đã nghiệm thu](milestones/05-receipts-reimbursements.md)
- [Chạy storage và bản thử Mốc 5](runbooks/receipts-reimbursements.md)
- [Giao diện Mốc 5 desktop/mobile](design/05-receipts-reimbursements.md)

- [Mốc 6: cửa hàng và thanh toán QR — đã nghiệm thu](milestones/06-merchant-qr-payments.md)
- [Chạy Mốc 6](runbooks/merchant-qr.md)
- [Giao diện và kiểm tra Mốc 6](design/06-merchant-qr.md)

- [Mốc 7: quyết toán và đóng quỹ — đã nghiệm thu trên ví trình duyệt](milestones/07-settlements.md)
- [Chạy Mốc 7](runbooks/settlements.md)
- [Giao diện Mốc 7](design/07-settlements.md)

- [Mốc 8: lịch sử, giao diện và PWA](milestones/08-history-ui-pwa.md)
- [Độ phủ giao diện](ui-coverage.md)
- [Checklist iPhone/PWA](runbooks/mobile-checklist.md)

- [Mốc 9: kiểm thử tổng hợp và bàn giao demo — đã nghiệm thu](milestones/09-demo-handoff.md)
- [Ma trận T01–T30](test-matrix.md)
- [Kịch bản demo](demo-script.md)
- [Deploy HTTPS tạm](runbooks/deployment.md)
- [TTL/restore](runbooks/ttl-restore.md)
- [Backup/recovery](runbooks/recovery.md)

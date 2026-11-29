# Đối chiếu giao diện Mốc 4

Ngày 28/11/2026. Nguồn duy nhất: [TourPay Mobile — Quỹ du lịch + QR Demo](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478). Không dùng bản thiết kế web cũ.

Tiếp tục foundations/component đã kiểm chứng ở Mốc 2–3: Be Vietnam Pro, nền `#eef0ff`, primary `#1033ff`, chữ `#0a1440`, thẻ trắng bo góc 20px, nút tối thiểu 48px. Mobile xếp một cột; desktop mở rộng thành danh sách và chi tiết hai cột, giữ cùng nguồn thiết kế.

MCP Design Context đang bị giới hạn gói Starter; không có dữ liệu lớp riêng đầy đủ cho từng frame yêu cầu/phê duyệt trong lần này. Đã xem prototype công khai của chính file Mobile ở node `2:478`, nơi có số dư quỹ 280 và đã chi 120; ảnh tham chiếu bên dưới. Không tuyên bố đối chiếu từng pixel hoặc đã triển khai mọi màn trong Figma. QR, hoàn ứng, quyết toán và các tab thuộc mốc sau chưa dựng như chức năng thật.

Giao diện Mốc 4 bổ sung danh sách/chi tiết yêu cầu, form chia chi phí, bước xem lại, hai lượt duyệt, tổng/giữ/khả dụng, sửa/hủy/từ chối/hết hạn, thanh toán và biên nhận. Nội dung giao dịch từ contract/API thật, không dùng số 280/120 hardcode. Ảnh QA dùng quỹ vận hành đã thanh toán trên Testnet và một phiên kiểm tra tạm.

Đã kiểm tra không tràn ngang ở 320/390/1440px. Browser kiểm tra: biên nhận đúng hash, phần chia bốn người; form 10 chia ba đúng 3,34/3,33/3,33; xem lại chưa gọi prepare; chỉ bấm ký mới chuẩn bị giao dịch; ví giả lập từ chối nên không broadcast; tải lại không tự ký.

## Prototype tham chiếu

![Prototype Mobile](04-requests-payments/reference-overview.png)

## Mobile: yêu cầu và biên nhận thật

![Yêu cầu mobile](04-requests-payments/requests-390.png)

## Desktop: cùng dữ liệu và hệ thống giao diện

![Yêu cầu desktop](04-requests-payments/requests-1440.png)

## Bước xem lại trước khi ký

![Xem lại phần chia](04-requests-payments/review-390.png)

## Phục hồi khi đóng nhầm hộp ký — 29/11/2026

Panel chờ ký dùng cùng thẻ/nút hiện có, thêm “Dừng chờ ký” và hướng dẫn kiểm tra/kết nối lại. Bản này không chỉnh Figma. Browser tái hiện ví im lặng rồi dừng/thử lại cùng intent; phản hồi cũ không submit.

![Dừng và tiếp tục chờ ký](04-requests-payments/signature-wait-390.png)

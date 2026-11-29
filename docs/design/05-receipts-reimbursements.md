# Giao diện Mốc 5 — Hóa đơn và hoàn ứng

Nguồn duy nhất: [Figma TourPay Mobile](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478). Không dùng Figma web cũ. Lần đọc MCP Figma trong Mốc 5 gặp giới hạn Starter; tái sử dụng nền tảng/component đã được chấp nhận từ bản Mobile, chưa xác minh độ khớp pixel của màn hoàn ứng với Figma.

Nền `#eef0ff`, hành động `#1033ff`, chữ `#0a1440`, Be Vietnam Pro, card trắng bo 20px và nút tối thiểu 48px theo UI hiện có. Desktop mở rộng cùng hệ thống thành ba thẻ số liệu và lưới; mobile đọc một cột. Không tạo một bộ giao diện desktop khác.

Màn đã triển khai: danh sách khoản ứng/trạng thái, số dư và nghĩa vụ; chọn hóa đơn rồi nhập tiền/phần chia; xem lại trước ký; chứng từ trong chi tiết duyệt; hoàn ứng và biên nhận; lập lại nghĩa vụ chưa hoàn. Giao dịch dùng lại trạng thái intent và nhánh phục hồi chữ ký Mốc 4.

Cập nhật theo phản hồi khi nghiệm thu: tách **Xem hóa đơn** và **Tải tệp**. Xem mở dialog responsive, ảnh nằm gọn trong vùng xem, PDF dùng trình xem trình duyệt; header tên tệp/nút đóng và footer tải riêng. Dùng nền/token hiện có, không thêm thư viện hoặc thay đổi quyền API. Đóng hoặc đổi phiên thu hồi Blob URL. Chủ dự án đã xác nhận thử xem trên trình duyệt và điện thoại thành công ngày 29/11/2026.

- [Xem PDF mobile](m5-preview/pdf-390.png)
- [Xem PDF desktop](m5-preview/pdf-1440.png)
- [Xem ảnh mobile](m5-preview/image-390.png)

Browser QA bằng Edge headless qua HTTPS, API/S3 thật và snapshot quỹ Testnet. 320/390/1440px không tràn ngang; đã xem ảnh danh sách và màn review. Download và upload qua cùng origin; đây là bằng chứng browser QA riêng. Chủ dự án sau đó đã xác nhận xem thực tế trên điện thoại và trình duyệt; không mở rộng sang mọi phiên bản Safari/Varial.

- [Mobile 320px](m5/expenses-320.png)
- [Mobile 390px](m5/expenses-390.png)
- [Desktop 1440px](m5/expenses-1440.png)
- [Review khoản ứng 40 trước ký](m5/review-390.png)

Ảnh là dữ liệu ví vận hành và hóa đơn tổng hợp dùng thử, không phải hóa đơn cá nhân. [Kết quả kỹ thuật và nghiệm thu](../milestones/05-receipts-reimbursements.md).

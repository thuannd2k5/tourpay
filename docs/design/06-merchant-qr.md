# Giao diện Mốc 6 — Cửa hàng và QR

Nguồn duy nhất: [TourPay Mobile](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478). Đọc được overview cùng screenshot qua Figma; lệnh metadata tiếp theo bị giới hạn Starter nên chưa đọc riêng frame QR. Các màn mới dùng nền tảng Mobile đã chốt: Be Vietnam Pro, nền tím nhạt, nút xanh, thẻ trắng bo góc và cùng thành phần yêu cầu/khôi phục giao dịch. Không dùng Figma web cũ hoặc tuyên bố khớp pixel từng frame QR.

Đã xem ảnh chụp 390 và 1440 px, kiểm tra không tràn ngang ở 320/390/1440 px. Desktop dùng hai cột đọc QR và nội dung đơn; mobile xếp dọc. Người nhận/số tiền khóa theo đơn, phần chia độc lập; khi thay QR, review cũ bị xóa ngay cả khi ảnh/nội dung mới bị lỗi. Camera được mở theo thao tác người dùng, dừng khi rời màn hình, chuyển nền hoặc đọc thành công.

![Xem lại QR mobile](m6/review-390.png)

![Xem lại QR desktop](m6/review-1440.png)

![Đơn đã trả](m6/paid-390.png)

Ảnh lấy từ browser qua HTTPS với API/PostgreSQL/RPC thật, quỹ vận hành riêng; không dùng tài khoản/private key người dùng. Browser adapter chỉ trả public key và từ chối ký. Chữ ký và chuyển token thật được kiểm chứng riêng bởi bài Testnet có journal và receipt công khai. Kết quả này không thay thế thử camera Safari/Varial trên iPhone của chủ dự án.

[Báo cáo và kịch bản nghiệm thu](../milestones/06-merchant-qr-payments.md).

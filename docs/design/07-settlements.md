# Giao diện Mốc 7

Nguồn duy nhất: [Figma TourPay Mobile](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478). Đã đọc overview/screenshot; giới hạn Starter ngăn đọc riêng frame quyết toán. Dùng layout/thành phần hiện có, không khẳng định khớp pixel frame chưa đọc. Không dùng Figma web cũ hoặc asset ảnh ngoài thiết kế.

Route `/trips/[tripId]/settlement`, từ quỹ ABI 6. Next.js responsive: thẻ hai cột desktop, một cột mobile, màu #eef0ff / #1033ff / #0a1440, Be Vietnam Pro. Có loading/error/sai ví/chưa khóa/chờ mọi xác nhận/chờ thu thiếu/nhận hoàn/đã đóng.

Thẻ hiện đóng góp, phần chi, hoàn ứng đã nhận, số ròng, đã nộp/nhận và còn lại. Ví hiện tại đánh dấu Bạn, mở được địa chỉ đầy đủ. Nút mở review, nút ký riêng mới gửi yêu cầu. Số tiền thay đổi ở phiên khác vô hiệu hóa review cũ. Không đổi người nhận.

Giữ phục hồi chữ ký và biên nhận từng người; API/chain không chắc chắn thì không cho ký mới. Lịch sử chi/hóa đơn vẫn truy cập khi quyết toán/đã đóng. QR chỉ tạo yêu cầu khi bản đọc quỹ mới nhất vẫn ACTIVE.

Playwright thử ba phiên độc lập và bề rộng 320/390/1440; kết quả/screenshot ở [biên bản Mốc 7](../milestones/07-settlements.md). Safari/Varial thật chờ chủ dự án; PWA cài đặt thuộc TP19.

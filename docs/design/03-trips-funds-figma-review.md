# Đối chiếu giao diện Mốc 3

Nguồn duy nhất: [TourPay Mobile](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478). Đã xem prototype các frame Chuyến đi 2:338, Tạo chuyến đi 2:408 và Tổng quan 2:478. Kế thừa foundations/components MCP từ Mốc 2: Be Vietnam Pro, nền #eef0ff, primary #1033ff, text #0a1440, card radius20, button cao48/radius14. MCP Starter chạm hạn mức đọc context mới; không tuyên bố khớp từng pixel hoặc đã kiểm kê hết layer/màn của app.

Triển khai danh sách/tạo/chi tiết chuyến đi và luồng quỹ theo cùng hệ giao diện responsive. Email đăng nhập mô phỏng được thay bằng chữ ký ví; số tiền và thành viên lấy dữ liệu thật. Chỉ hiển thị chức năng thuộc Mốc 3, chưa nối nút chi tiêu/QR của các mốc sau.

- [Biểu mẫu tạo chuyến đi](m3/app-trip-create.png).
- [Quỹ trên mobile390](m3/app-fund-mobile.png).
- [Quỹ trên desktop1440](m3/app-fund-desktop.png).

Ảnh quỹ đọc contract Testnet thật400 DEMOUSD, qua session kiểm tra riêng; trạng thái đọc sau reload cần kết nối lại ví để ký. Browser kiểm tra320/390/1440 không tràn ngang. Không chỉnh file Figma hoặc dùng bản web cũ. Tính năng cài PWA đầy đủ thuộc TP19.

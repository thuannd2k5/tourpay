# Nghiệm thu giao diện TourPay B

Bản giao diện đã cập nhật tại https://app.tourpay.xyz ngày 03/12/2026. Người dùng đã yêu cầu commit bản giao diện trước khi sửa phần kết nối Varial.

## Thay đổi

- Nền lavender sáng, thẻ trắng, màu xanh thương hiệu; giữ wordmark `tourpay.`.
- Màn logo ngắn khi tải ứng dụng; bỏ qua nếu thiết bị bật giảm chuyển động. Không chặn thao tác hoặc gọi giao dịch.
- Thanh bên desktop, thanh dưới và menu Thêm trên điện thoại; có phím Escape, khôi phục tiêu điểm, liên kết bỏ qua điều hướng.
- Gọn lại kết nối ví và thẻ chuyến đi; đồng bộ thẻ số dư, biểu mẫu, báo cáo và các trang nghiệp vụ bằng CSS.
- Bỏ nhãn Bản thử nghiệm; vẫn hiển thị đúng Stellar Testnet và DEMOUSD.
- Không thay API, hợp đồng, phép tính, điều kiện duyệt hoặc các hàm kết nối/ký/phục hồi giao dịch.

## Bằng chứng kiểm tra

- 145/145 kiểm tra FE; 15/15 kiểm tra trình duyệt; lint và production build có kiểm tra TypeScript đạt.
- 17 tổ hợp trang/kích thước (390, 768, 1440), thêm kiểm tra 360/1024 cho chuyến đi: không tràn ngang; không có lỗi JavaScript hoặc API ghi từ điều hướng.
- Kiểm tra mới đã tái hiện lỗi trước khi sửa: logo hiện lại khi ô nhập mất tiêu điểm; nút có tiêu điểm bị thanh dưới che. Cả hai đạt sau sửa.
- HTTPS: trang, CSS/JavaScript, manifest, API readiness đạt; nền thực tế đúng màu B; WalletConnect tạo QR và Hủy kết nối thành công.
- Hóa đơn cũ qua HTTPS tải đúng checksum; truy cập không đăng nhập bị từ chối.
- Chỉ thay container FE. BE, PostgreSQL, storage, tunnel và dữ liệu được giữ nguyên.

## Các quyết định và giới hạn

1. Dùng mẫu B đã được chọn làm thiết kế được duyệt, không thêm vòng xác nhận. Nếu khác mong đợi về thẩm mỹ, điều chỉnh trong nghiệm thu.
2. Không commit trước nghiệm thu theo yêu cầu người dùng. Đổi lại, thay đổi tiếp tục nằm trong working tree trên nhánh codex/ui-lavender-b.
3. Màn logo chỉ trang trí bằng CSS, ngắn và tắt khi giảm chuyển động. Người dùng chế độ này sẽ vào app ngay.
4. Kiểm tra trình duyệt không thay cho iPhone/VoiceOver/vùng an toàn thực tế. Cần người dùng đối chiếu trên điện thoại và ký thử một thao tác nhỏ hoặc Cancel.
5. Người triển khai đối chiếu ảnh B trực tiếp, người rà soát đối chiếu bản mô tả. Khác biệt thẩm mỹ nhỏ có thể cần chỉnh sau nghiệm thu.
6. Giữ thông báo ở thanh bên, menu và đầu trang; các chỗ dùng chung dữ liệu và chu kỳ truy vấn hiện có. Nếu xuất hiện lưu lượng thừa, cần đo riêng.
7. Preview local phải khởi động lại sau build để khớp tên tệp CSS mới. Docker thay container nguyên khối; bản HTTPS đã kiểm tra đầy đủ CSS/JS thành công.

## Hai điểm nhỏ ghi nhận để tinh chỉnh sau

- Ô nhập phần chi phí riêng vẫn có cỡ chữ cũ, có thể khiến iPhone phóng to khi nhập.
- Nhãn hỗ trợ đọc màn hình của logo trên điện thoại nói trang chủ trong khi đích đến là chuyến đi. Điều hướng hiển thị và liên kết vẫn hoạt động.

## Người dùng kiểm tra

1. Mở lại HTTPS trên máy tính và Safari/PWA iPhone; tải lại nếu còn giao diện cũ.
2. Xem logo, kết nối ví, danh sách và chi tiết chuyến đi; mở Thêm để đến Cửa hàng/Hồ sơ/Cài đặt.
3. Xem báo cáo, hóa đơn, biểu mẫu và thử Cancel một yêu cầu ký; kiểm tra không có nút bị che hoặc chữ tràn.

Chỉ cần build lại FE khi sửa tiếp giao diện:

```powershell
docker compose --profile app up -d --build --no-deps fe
```

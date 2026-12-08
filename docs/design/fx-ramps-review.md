# UI0 — Hồ sơ, đa tiền tệ và nạp/rút mô phỏng

Ngày: 07/12/2026. Trạng thái: **chủ dự án đã duyệt UI0; chức năng đang triển khai theo các gate**.

Giữ phong cách lavender B. Mẫu nằm riêng trong tài liệu; không thay đổi TourPay đang chạy, không gọi API/ví, không tạo số dư hay giao dịch.

## Xem mẫu

Từ thư mục checkout chứa tài liệu này:

```powershell
node docs/design/fx-ramps/serve.mjs
```

Mở [bản mẫu trên máy tính](http://127.0.0.1:3210/). Chọn màn hình và chế độ điện thoại/máy tính ở thanh điều khiển. Địa chỉ này chỉ dùng trên máy đang chạy server; các ảnh bên dưới dùng để xem bố cục điện thoại mà không cần triển khai ra Internet.

| Màn hình | Điện thoại 390px | Máy tính 1440px |
| --- | --- | --- |
| Hồ sơ đầy đủ, giai đoạn B | [Xem ảnh](fx-ramps/profile-390.png) | [Xem ảnh](fx-ramps/profile-1440.png) |
| Hồ sơ giai đoạn A, chưa có tài khoản mô phỏng | [Xem ảnh](fx-ramps/profile-a-390.png) | [Xem ảnh](fx-ramps/profile-a-1440.png) |
| Nhập khoản chi USDC/VND/THB | [Xem ảnh](fx-ramps/expense-input-390.png) | [Xem ảnh](fx-ramps/expense-input-1440.png) |
| Xem lại 105 THB → 3 USDC | [Xem ảnh](fx-ramps/expense-390.png) | [Xem ảnh](fx-ramps/expense-1440.png) |
| Làm tròn 1 THB → 0,03 USDC | [Xem ảnh](fx-ramps/rounding-390.png) | [Xem ảnh](fx-ramps/rounding-1440.png) |
| Nhập tiền nạp | [Xem ảnh](fx-ramps/deposit-input-390.png) | [Xem ảnh](fx-ramps/deposit-input-1440.png) |
| Xem lại tiền nạp | [Xem ảnh](fx-ramps/deposit-390.png) | [Xem ảnh](fx-ramps/deposit-1440.png) |
| Nhập tiền rút | [Xem ảnh](fx-ramps/withdraw-input-390.png) | [Xem ảnh](fx-ramps/withdraw-input-1440.png) |
| Xem lại tiền rút | [Xem ảnh](fx-ramps/withdraw-390.png) | [Xem ảnh](fx-ramps/withdraw-1440.png) |
| Phiếu MoneyGram mô phỏng | [Xem ảnh](fx-ramps/cash-390.png) | [Xem ảnh](fx-ramps/cash-1440.png) |
| Các trạng thái và phục hồi | [Xem ảnh](fx-ramps/states-390.png) | [Xem ảnh](fx-ramps/states-1440.png) |

## Số liệu minh họa

- Hồ sơ: ví cá nhân 5 USDC Testnet; XLM dành cho phí mạng hiển thị riêng. Tài khoản mô phỏng có 375.000 VND và 1.000 THB, tiền đang giữ bằng 0. Đây là ảnh chụp trạng thái mẫu, không phải khoản cấp ban đầu của hệ thống.
- Nạp từ cùng số dư trên: 125.000 VND → 5 USDC; còn 250.000 VND. Rút là ví dụ độc lập từ số dư ban đầu: 4 trong 5 USDC → 100.000 VND; còn 1 USDC.
- Tỷ giá cố định giả định: 25.000 VND hoặc 35 THB cho 1 USDC; phí mô phỏng bằng 0. Phí mạng XLM được tách riêng.
- Quỹ chuyến đi là ví dụ độc lập: 15 USDC, chi 105 THB tương ứng 3 USDC, còn 12 USDC. Chia đều ba người chịu 1 USDC/người. Trường hợp làm tròn là 1 THB → 0,03 USDC, mỗi người 0,01 USDC.
- Phiếu MoneyGram là một trường hợp độc lập: chuyển 3 USDC Testnet, chờ nhận 105 THB mô phỏng. Không dùng phiếu này tại dịch vụ MoneyGram thật.

## Phạm vi bản mẫu

Thanh chọn màn hình, chế độ hiển thị và các lựa chọn tiền tệ có thể tương tác cục bộ. Nút nghiệp vụ chỉ hiển thị thông báo minh họa, không thực hiện giao dịch. Các giá trị là mẫu có sẵn, chưa phải bộ tính tiền hay form hoàn chỉnh.

Phương thức ngân hàng đang được chọn trong form mẫu; MoneyGram được minh họa riêng qua phiếu nhận tiền. Việc chọn phương thức và nối đầy đủ các bước sẽ thực hiện trong kế hoạch B, không được suy ra là đã chạy từ UI0.

Hồ sơ giai đoạn A chỉ có số dư on-chain. Tài khoản fiat mô phỏng chỉ đưa vào ứng dụng thật sau khi các API giai đoạn B hoàn tất; không chèn số dư giả cứng vào sản phẩm.

Các trạng thái mẫu gồm dịch vụ dự trữ tạm dừng, thiếu USDC dự trữ, chờ ký, chưa rõ kết quả, đang xác minh dừng và FX chưa xác minh. Trạng thái FX chưa xác minh không dẫn sang màn sẵn sàng ký.

## Kiểm tra bản mẫu

Đã kiểm tra 11 màn hình tại 320/390/768/1440px (44 lượt hiển thị), xuất 22 ảnh ở 390/1440px. Không tràn ngang, không lỗi JavaScript, không gửi yêu cầu ra ngoài hoặc yêu cầu thay đổi dữ liệu. Kiểm tra cú pháp và ESLint của hai tệp JavaScript đạt.

Năm kiểm tra hồi quy đã được chạy trước/sau chỉnh sửa: thông báo dịch vụ tạm dừng; FX chưa xác minh không mở màn ký; số dư nạp/rút khớp Hồ sơ; nội dung phân biệt chữ ký chi từ ví cá nhân với khoản nạp do dự trữ gửi. Cả năm đạt sau chỉnh sửa.

Ảnh xuất toàn trang đặt thanh điều hướng điện thoại ở cuối trang để không che nội dung; khi xem trực tiếp, thanh này cố định ở dưới màn hình. Font Be Vietnam Pro được đóng gói cục bộ cùng giấy phép OFL trong `fx-ramps/fonts/LICENSE.txt`.

Chưa chạy kiểm thử nghiệp vụ/backend vì UI0 không thay đổi mã sản phẩm. **UI0 đã được chủ dự án chốt. Chưa commit hoặc đưa bản mẫu lên website; phần nền tảng A1–A4 đang thực hiện.**

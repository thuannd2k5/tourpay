# Kết nối Varial trực tiếp trên điện thoại

Giao diện lavender B đã được commit riêng: `74935ec` — `Refresh TourPay with responsive lavender UI`.

Bản sửa kết nối nằm riêng trên nhánh `codex/varial-mobile-connect`, chưa commit để người dùng kiểm tra trên iPhone.

## Thay đổi

- Trên iPhone/iPadOS/Android, sau khi tạo yêu cầu WalletConnect, hiện nút **Mở Varial để kết nối**. Trang đưa phần này vào tầm nhìn trên màn hình nhỏ.
- Nút mở ứng dụng chỉ chạy khi người dùng nhấn; dùng đúng native link `freighterwallet://wc-redirect` của Varial. Không mở tự động, không coi việc mở ví là đã đồng ý.
- Liên kết truyền đúng URI hiện có, mã hóa một lần. Kiểm tra lại thời hạn ngay khi nhấn, kể cả sau khi quay lại từ nền.
- QR và sao chép chuyển vào mục dự phòng trên điện thoại. Trên desktop vẫn hiện QR.
- Giữ nguyên Hủy kết nối, giới hạn thời gian, chọn tài khoản Testnet, đăng nhập, ký và nghiệp vụ quỹ.

## Căn cứ

- WalletConnect Explorer API v3, mục Varial: native link `freighterwallet://wc-redirect`, không có universal link. Không ghi project ID hoặc URI kết nối vào tài liệu.
- [Đăng ký scheme iOS của Varial](https://github.com/stellar/freighter-mobile/blob/main/ios/freighter-mobile/Info.plist).
- [Cách Varial nhận URI và xử lý mở ứng dụng](https://github.com/stellar/freighter-mobile/blob/main/src/hooks/useWalletKitEventsManager.ts).

## Kiểm tra

- 8 kiểm tra mới đã thất bại trước sửa và đạt sau sửa; toàn bộ FE 153/153.
- Lint và production build có kiểm tra TypeScript đạt.
- Các luồng trình duyệt gồm QR, từ chối ký/phục hồi và quyết toán đạt 15/15 trên bản cuối.
- Rà soát độc lập không có lỗi Critical/Important; một bổ sung kiểm tra nhỏ để tách riêng hạn URI 30 giây và hạn chờ 5 phút được ghi nhận cho lần sau. Hiện helper đã kiểm tra URI hết hạn và nút kiểm tra đồng bộ cả hai hạn.
- Đối chiếu HTTPS bản cuối đạt: liên kết mobile đúng và giải mã về cùng URI; nút nằm trong màn hình 390×670 sau khi tạo yêu cầu; trở lại trang giữ cùng yêu cầu; Hủy và thử lại tạo yêu cầu mới đúng lúc; QR desktop, CSS/JS và API readiness đạt. Không có lỗi JavaScript hoặc API ghi từ kiểm tra kết nối.

## Kiểm thử trên iPhone thật

1. Mở lại https://app.tourpay.xyz trong Safari hoặc PWA, tải lại để nhận bản mới.
2. Bấm **Kết nối ví iPhone / WalletConnect**, sau đó **Mở Varial để kết nối**. Chọn Mở nếu iOS hỏi.
3. Trong Varial, chọn đúng ví và Testnet, xác nhận kết nối. Quay lại đúng tab/PWA TourPay vừa mở yêu cầu.
4. Bấm **Đăng nhập bằng ví** nếu được yêu cầu và ký xác nhận đăng nhập trong Varial.
5. Thử Hủy một lượt kết nối rồi thực hiện lại; không cần chụp/gửi QR. Đối chiếu riêng Safari và PWA nếu dùng cả hai.

Giới hạn: trình duyệt mô phỏng kiểm tra được liên kết và vòng đời yêu cầu, không chứng minh được iOS mở ứng dụng đã cài hoặc hộp xác nhận trên Varial 1.31.30/iOS26.2. Người dùng nghiệm thu bước này trước khi commit bản sửa.

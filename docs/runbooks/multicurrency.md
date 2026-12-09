# VND/THB và Circle USDC Testnet

Tiền VND/THB trong khoản chi là giá trị ghi nhận trên hóa đơn. Ví chỉ chuyển Circle USDC Testnet; XLM dùng cho phí mạng. Chưa bật tài khoản ngân hàng, MoneyGram hoặc nạp/rút mô phỏng ở giai đoạn A.

## Tỷ giá và bản xem lại

Chính sách ban đầu `DEMO-FX-1`: 1 USDC = 25.000 VND hoặc 35 THB. Đây là tỷ giá giả định, không phải tỷ giá thị trường. Operator thêm revision mới, không sửa/xóa chính sách đã dùng.

Nhập tiền gốc → BE báo giá 5 phút → bản xem lại cố định → người dùng ký. Số USDC làm tròn lên bước 0,01; phần chia tùy chọn nhập bằng USDC. Giao diện hiển thị thêm phần tiền gốc tương ứng. Sau khi chuẩn bị lượt ký, thử lại/tải trang dùng cùng binding và cùng giao dịch; hết hạn hoặc bỏ lượt ký phải xem lại trước lượt mới.

Đơn QR lưu mã xác minh FX bằng ABI7. Khách nhận một bản xem lại riêng từ snapshot đã xác minh của đơn, kể cả khi báo giá ban đầu hết hạn. Không lấy tỷ giá hiện tại hoặc dùng lại quote riêng của cửa hàng. QR v1 giữ nguyên cấu trúc.

Hoàn ứng giữ receipt SHA-256 riêng. Khi lập lại yêu cầu đã kết thúc, nội dung/memo/proof không đổi, binding mới liên kết với bản thành công gốc. Không ghi thêm chi phí khi hoàn tiền hoặc khi gửi lại một khoản đã ghi nhận.

## Dữ liệu cũ và báo cáo

Contract cũ trong registry tiếp tục phục vụ quỹ cũ; không nâng cấp quỹ đang giữ tiền. Muốn tạo đơn FX cần triển khai một contract ABI7 mới và giữ bản đăng ký cũ. USDC/DEMOUSD không có FX vẫn đọc được, không tự gắn tỷ giá.

Tổng chi, số ròng và quyết toán đọc bằng USDC từ Stellar. Tổng tiền gốc VND/THB tách riêng, chỉ cộng chi phí đã xác minh: chi trực tiếp/QR đã trả và hoàn ứng đã ghi nhận (kể cả chưa hoàn). Không cộng pending hoặc nhân đôi cùng khoản hoàn ứng. Thiếu proof hiển thị chưa đầy đủ; không phục dựng bằng tỷ giá mới.

## Sao lưu và phục hồi

Quy trình `npm run demo:backup -- create` dùng pg_dump toàn schema public và kho hóa đơn mã hóa như trước, nên bao gồm FxRatePolicy, FxQuote, FxBinding, TransactionIntent và ChainEvent. Giữ khóa backup ngoài repo. Khôi phục sang database mới theo [runbook recovery](recovery.md), không ghi đè database đang dùng.

Kiểm thử `fx-reports.e2e-spec.ts` dump schema thử nghiệm, mã hóa/giải mã, restore vào database `tourpay_restore_fx_*` riêng rồi đối chiếu snapshot cũ sau đổi policy. Khi bỏ bằng chứng intent trong bản phục hồi, báo cáo phải đánh dấu thiếu thông tin, giữ tổng USDC. Fixture tự dọn đúng database được tạo, không chạm public hoặc kho hóa đơn thật.

## Triển khai và nghiệm thu

Sau khi kiểm tra local và được chủ dự án cho phép cập nhật bản chạy: sao lưu → deploy ABI7 mới bằng script hiện có → giữ registry lịch sử → build BE rồi FE tuần tự → thay riêng app containers. Không chạy đồng thời các build nặng trên máy 16 GB RAM. Không đưa signer/operator keys hoặc tunnel token vào image/Git.

Hướng dẫn ký thật ở [ma trận nghiệm thu](../milestones/fx-multicurrency.md). Chỉ chủ ví ký thao tác cá nhân. Không dùng kết quả Playwright giả lập để khẳng định ví iPhone hoặc giao dịch Testnet thật đã chạy.

## Bản đang chạy để nghiệm thu

A2 đã triển khai trên https://app.tourpay.xyz bằng worktree codex/fx-ramps-ui0. A2 đã được chủ dự án nghiệm thu ngày 09/12/2026. Dùng thư mục C:/Users/ASUS TUF/.codex/worktrees/fx-ramps-ui0/TourPay để khởi động/build bản A2; cấu hình riêng và tunnel token đã được giữ trong các đường dẫn Git bỏ qua. Các container vẫn thuộc project tourpay và dùng volume hiện có.

Khởi động lại 5 dịch vụ bằng Docker Desktop hoặc, tại thư mục trên:

```powershell
docker compose --profile storage --profile app --profile tunnel up -d
```

Contract đang hoạt động cho chuyến đi mới là ABI7, revision m10-fx-usdc-v1. Ảnh rollback tourpay-be:pre-fx-a2 và tourpay-fe:pre-fx-a2 được giữ. A2 đã được nghiệm thu và cho phép commit; phần B chưa bắt đầu. Giữ worktree khi container đang dùng cấu hình của nó.

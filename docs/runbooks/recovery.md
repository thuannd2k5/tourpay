# Sao lưu, phục hồi và đối soát demo

DB là chỉ mục và nghiệp vụ ngoài chuỗi; số dư và quyền chi do contract quyết định. Restore DB không đảo ngược giao dịch Stellar. Không sửa SUCCESS thành chưa trả, không xóa Order đã trả để thử lại và không gửi một khoản mới khi hash cũ chưa rõ.

## Backup trên máy hiện tại

```powershell
npm run demo:backup -- create
npm run demo:backup -- verify .local/backups/TEN_FILE.tpbk
```

CLI chỉ nhận DB demo local cấu hình trong `.env`, dùng pg_dump custom schema public và tải các object S3 riêng tư (tối đa 2.000 object/64 MB tổng, 10 MB mỗi file). Archive AES-256-GCM ở `.local/backups/`, bị loại khỏi Git. Khóa mã hóa nằm riêng `%USERPROFILE%\.tourpay\backup\key.bin`; không đóng gói trong archive, không log và không đưa vào bundle app. Cần giữ bản khóa riêng ở nơi chủ máy kiểm soát; mất khóa thì không giải mã được. Backup chứa dữ liệu riêng, không gửi file này lên Git/chat.

`verify` giải mã/kiểm tra trước khi ghi, tạo DB ngẫu nhiên `tourpay_restore_<id>` và object prefix `restore-check/<id>/`, dùng pg_restore chỉ trên DB mới. File được đọc lại kiểm tra SHA-256; tham chiếu ReceiptUpload đổi sang bản sao. Session và WalletChallenge ở DB khôi phục bị xóa để yêu cầu đăng nhập mới. Cuối bài thử dọn **đúng DB/prefix vừa tạo**, không reset DB/public object gốc. Nếu cleanup lỗi, báo lỗi và giữ tên DB/prefix trong kết quả cục bộ để người vận hành xử lý đúng phạm vi; không xóa hàng loạt volume.

Ngày 02/12/2026 đã tạo archive và verify thật với 5 chứng từ; 8 chuyến đi/25 thành viên/24 payment projection được phục hồi, session bị vô hiệu hóa. Archive hash `0f8676171f27a8e9f92e96964f6f1d55496a3f9658ad9d009a7dad76edbf3349`. Đây là kiểm tra bản sao tại thời điểm backup, không cam kết backup nhất quán khi app vẫn đang ghi liên tục.

## Giữ một bản phục hồi để chuyển sang

```powershell
npm run demo:backup -- restore .local/backups/TEN_FILE.tpbk
```

Lệnh vẫn tạo **DB và prefix mới**, không thay DB gốc và không tự đổi app sang DB mới. Ghi lại kết quả, dừng API ghi, đối chiếu chain/receipt rồi mới đổi DATABASE_URL có chủ đích. Trong Docker cần điều chỉnh cả POSTGRES_DB/DB URL override đồng bộ; không đặt tên DB restore làm nguồn backup mà chưa rà cấu hình. Sao lưu lại trước chuyển, giữ DB cũ để quay về. Máy khác cần PostgreSQL tương thích, S3 riêng, `.env` và khóa backup riêng được chuyển bằng kênh chủ máy kiểm soát; CLI hiện tại tối ưu cho máy demo này.

## Kết quả giao dịch chưa rõ / mạng chậm

1. Giữ transaction intent/hash; kiểm tra trạng thái cùng hash. Việc tính hash trước ký không chứng minh giao dịch đã lên chain; explorer có thể chưa tìm thấy.
2. SUCCESS: đọc receipt/metadata và số dư contract, replay projector idempotent; không gửi thêm. FAILED: giải thích lỗi và dựng lại theo nội dung hiện tại. NOT_FOUND/chưa rõ: kiểm tra time bounds và ví cũ trước tiếp tục; không tự đánh dấu thành công.
3. Metadata đã lưu có thể replay sau restart. Receipt cũ ngoài retention, không có archive phù hợp phải báo thiếu lịch sử; không tự bịa sự kiện từ số dư.
4. Khi storage thiếu/archive, thực hiện [TTL/restore](ttl-restore.md). Không gọi initialize/create cùng ID để “phục hồi”. Khi tiền hoặc tổng nghĩa vụ chưa đối soát được thì chưa cho demo các thao tác chi.

## Reset môi trường thử

Ưu tiên tạo chuyến đi mới bằng các ví hoạt động được. Chỉ dùng `npm run demo:setup:new` khi muốn một môi trường tài sản/khóa vận hành mới trên Testnet; đọc [testnet setup](testnet-setup.md). Lệnh không khôi phục số dư quỹ môi trường cũ. Không dùng Mainnet, không chia sẻ seed và không xóa thư mục journal để cấp/chuyển lặp.

## C: nhật ký độc lập mới hơn checkpoint

Khi tính năng nạp/rút mô phỏng đã bật, xem [runbook chuyên biệt](simulated-ramps-recovery.md). Backup mới chứa snapshot journal mã hóa, nhưng chỉ bản DB/chứng từ vẫn chưa đủ để mở lại producer sau các giao dịch phát sinh muộn hơn. Phục hồi ramp yêu cầu snapshot mới nhất và SHA đã giữ riêng, tạo DB/journal mới và giữ paused cho tới đối soát; không sửa DB nguồn.

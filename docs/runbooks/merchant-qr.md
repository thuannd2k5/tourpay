# Chạy Mốc 6 — Cửa hàng và QR

Chạy PowerShell tại `D:\LearnCode\videcode\TourPay`. Dùng môi trường, storage, token và keystore hiện có; không xóa volume/journal, không tạo lại token để restart.

```powershell
docker compose --profile storage up -d postgres object-storage
npm run db:migrate
$env:NEXT_PUBLIC_API_URL='/api/backend'
npm run build
```

Terminal API:

```powershell
npm run start --workspace=@tourpay/be
```

Terminal FE:

```powershell
node node_modules/next/dist/bin/next start fe --hostname 127.0.0.1 --port 3100
```

Kiểm tra [readiness](http://127.0.0.1:3100/api/backend/health/ready). Khi cần iPhone ký, mở tunnel theo phạm vi đã cho phép:

```powershell
& .\.local\tools\cloudflared.exe --no-autoupdate tunnel --url http://127.0.0.1:3100 --protocol http2
```

Thêm đúng URL HTTPS mới vào `FE_ADDITIONAL_ORIGINS` trong `.env`, restart API. Không wildcard origin, không dùng lại session của domain cũ, không đổi domain khi chưa rõ giao dịch đang mở. Dừng đúng tiến trình FE trước khi build lại, không chạy hai bản cùng cổng.

`fund-deployment.json` chọn revision QR ABI v5; `.env` pin `TOURPAY_CONTRACT_ID` phải khớp record hiện hành. Lưu toàn bộ `fund-deployments` cũ để quỹ cũ tiếp tục đọc đúng contract. Tạo quỹ mới cho QR, không sửa record quỹ cũ sang contract mới.

```powershell
npm run demo:prove:qr
```

Lệnh đối soát dùng ví vận hành và journal ngoài repo. Bài thử tạo hai quỹ độc lập, chỉ một quỹ trả đơn 40. Chạy lại dùng hash/checkpoint cũ; không gửi thêm token. Nếu gặp trạng thái chưa rõ, giữ journal để tra receipt. Chưa có lịch chạy tự động.

Kiểm thử trình duyệt có thể chạy lại sau khi build, dùng Microsoft Edge đã cài trên Windows:

```powershell
npm run test:e2e --workspace=@tourpay/fe -- qr-payment
```

Lệnh tự mở bản production cục bộ cổng 3100 nếu chưa chạy; nếu đã có FE thì dùng lại. Bài này dùng API/RPC fixture, ví giả chỉ trả public key, không ký/gửi token. Nó kiểm tra canvas QR, giải mã ảnh thật, review và receipt. Bài proof Testnet ở trên và nghiệm thu camera/Varial thật là các lớp kiểm chứng riêng.

Trong app: [Cửa hàng](http://127.0.0.1:3100/merchant) và [Quét QR](http://127.0.0.1:3100/pay/scan). Camera cần quyền truy cập và HTTPS/localhost; dùng ảnh PNG/JPEG tối đa 10 MiB khi không mở được camera. Ảnh QR được xử lý tại trình duyệt, không lưu S3. Quét WalletConnect ở trong ví để kết nối; quét đơn ở TourPay để thanh toán.

[Kịch bản và số dư mong đợi](../milestones/06-merchant-qr-payments.md).

## Sau khi Cancel trong ví

Nếu muốn thử lại đúng thao tác cũ, dùng **Tiếp tục giao dịch đang mở**. Nếu muốn chuyển đơn khác, dùng **Bỏ lượt ký chưa gửi** và chờ backend xác nhận “Đã bỏ lượt ký · Chưa gửi lên Stellar”. Nó chỉ đóng intent chưa gửi, không hủy yêu cầu chi/đơn QR trên contract hoặc giải phóng tiền đang giữ. Lượt đã gửi hoặc UNKNOWN chỉ đối soát. Hộp Varial bị ẩn/chưa phản hồi vẫn theo runbook iPhone; không xóa localStorage hoặc journal để ép tạo giao dịch khác.

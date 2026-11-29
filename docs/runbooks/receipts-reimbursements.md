# Chạy Mốc 5 — Hóa đơn và hoàn ứng

Chạy PowerShell tại `D:\LearnCode\videcode\TourPay`. Giữ `.env` và keystore vận hành ngoài Git. Không chép khóa người dùng vào backend.

## Storage và database

`.env` cần `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_TICKET_SECRET`; tham khảo `.env.example`. Secret storage và secret vé tải là hai giá trị riêng, đủ dài và ngẫu nhiên. FE không nhận các secret này.

```powershell
docker compose --profile storage up -d postgres object-storage
npm ci
npm run db:migrate
```

Storage cục bộ dùng `rustfs/rustfs:1.0.0-beta.9`, chỉ bind `127.0.0.1:59000`, volume riêng; console tắt. PostgreSQL bind 55432 như trước. S3 service tạo bucket khi chưa có, PUT xong kiểm tra HEAD, download xác minh lại SHA-256. Bucket riêng tư; không mở port S3 ra tunnel. Không chạy `docker compose down -v` vì sẽ mất cả dữ liệu thử.

Nếu chạy backend trong Docker profile `app`, đổi endpoint của BE thành hostname nội bộ `http://object-storage:9000`; endpoint loopback trong `.env.example` dành cho BE chạy trực tiếp trên Windows. Các volume Docker và PostgreSQL cần được sao lưu cùng nhau vì database chỉ giữ tham chiếu, không chứa bytes hóa đơn.

## Bản production cục bộ cho iPhone

Nếu các tiến trình hiện tại còn chạy thì không chạy thêm một bản trùng cổng. Khi cần build lại, dừng đúng FE/API của TourPay bằng Ctrl+C trong terminal của chúng trước; giữ PostgreSQL/storage.

```powershell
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

Mở [TourPay local](http://127.0.0.1:3100) và [readiness qua FE](http://127.0.0.1:3100/api/backend/health/ready). Cần `ready`/`connected`. Để iPhone ký, dùng HTTPS tunnel theo phạm vi đã được chủ dự án cho phép:

```powershell
& .\.local\tools\cloudflared.exe --no-autoupdate tunnel --url http://127.0.0.1:3100 --protocol http2
```

Thêm **chính xác** URL HTTPS được cấp vào `FE_ADDITIONAL_ORIGINS` trong `.env` (danh sách phân cách dấu phẩy), restart API; không dùng wildcard. Domain mới cần kết nối và đăng nhập lại, không dùng session/capability domain cũ. Không đổi tunnel khi còn giao dịch chưa rõ kết quả. Tắt tunnel bằng Ctrl+C khi kết thúc buổi thử.

## Đối soát contract

`fund-deployment.json` chọn `m5-reimbursements-v2`, ABI v4; lịch sử v1/v3 giữ trong `fund-deployments`. Quỹ đã tạo vẫn gắn contract ban đầu. Không đổi record quỹ cũ sang contract mới.

```powershell
npm run demo:prove:reimbursements
```

Lệnh dùng ví vận hành sẵn và journal. Chạy lại kiểm tra cùng hash, không tự góp hoặc hoàn thêm. Không xóa journal của giao dịch chưa xác định. Nếu đổi code/Wasm cần revision mới rõ ràng; không nâng cấp contract đang giữ quỹ. Metadata/chứng từ riêng tư nằm ngoài chuỗi; thiếu file cần phục hồi storage, không tạo một khoản chi khác để thay thế khoản đã trả.

## Ràng buộc vận hành

- Grant API ngắn hạn gắn exact session, không phải URL công khai để chia sẻ. Đăng nhập phiên khác phải xin grant mới, kể cả cùng một ví.
- Lượt upload hết hạn có thể được thu hồi nếu chưa COMPLETE. Object key mới cô lập PUT cũ về muộn; object bỏ dở có thể cần tác vụ thu gom sau này. Bản đầu chưa có daemon GC, quét virus hoặc OCR.
- Persistent TTL cho khoản ứng và marker chứng từ được chạm trong contract; simulation đọc không gia hạn trên mạng. Tiếp tục theo [runbook contract](fund-contract.md) về TTL/restore, chưa có daemon tự phục hồi.
- Quỹ tối đa 20 khoản ứng, 100 mã yêu cầu. Hoàn lại cùng nghĩa vụ mở cùng request ID ở phiên bản mới, không kẹt vì hết slot; vẫn cần hai ví khác người ứng duyệt lại.
- Nghĩa vụ đã ghi nhận không mất khi hủy/từ chối/hết hạn. Mốc 7 phải dùng outstanding để chặn quyết toán còn nghĩa vụ; chưa triển khai quyết toán ở Mốc 5.

[Bài nghiệm thu và số liệu mong đợi](../milestones/05-receipts-reimbursements.md).

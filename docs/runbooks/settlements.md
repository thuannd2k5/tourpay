# Chạy Mốc 7 — Quyết toán

PowerShell tại thư mục gốc TourPay. Giữ dữ liệu PostgreSQL, storage, cấu hình DEMOUSD, deployment cũ và journal; không xóa volume hoặc tạo lại asset để restart.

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

[Readiness](http://127.0.0.1:3100/api/backend/health/ready) phải ready/connected. Dừng đúng FE trước khi build, không phục vụ thư mục build đang bị ghi đè.

`infrastructure/stellar/fund-deployment.json` chọn ABI 6 / m7-settlements-v1. Pin `TOURPAY_CONTRACT_ID` trong `.env` phải khớp. Không sửa record quỹ cũ sang contract mới. [Nghiệm thu](../milestones/07-settlements.md) bằng quỹ mới.

Mở HTTPS theo phạm vi đã cho phép:

```powershell
& .\.local\tools\cloudflared.exe --no-autoupdate tunnel --url http://127.0.0.1:3100 --protocol http2
```

Thêm đúng origin HTTPS tạm vào `FE_ADDITIONAL_ORIGINS` của `.env`, restart API. Không wildcard hoặc dùng session domain cũ. Link hết hiệu lực khi dừng tunnel; giữ nguyên domain khi tra giao dịch chưa rõ.

## Kiểm tra kỹ thuật

```powershell
cargo test -p tourpay
npm test
npm run test:e2e --workspace=@tourpay/be
npm run lint
npm run typecheck
npm run build
npm run test:e2e --workspace=@tourpay/fe -- settlement
npm run demo:prove:settlements
```

Vitest chạy tuần tự trên Windows. DB test dùng schema riêng, không reset dữ liệu app. Playwright dùng fixture API và khóa ngẫu nhiên không có tiền trong tiến trình kiểm thử để ký envelope; không broadcast, không dùng ví người dùng. Proof Testnet dùng identity CLI demo vận hành riêng; backend không giữ khóa.

Proof chính: bốn người góp 100 → chi thường 120 → hoàn ứng Minh 40 → QR 40 → còn 200, phần chi 50/người; bốn xác nhận, bốn khoản hoàn 50, đóng về 0. Quỹ thiếu riêng: góp 10/100/100/100, chi 200; A nộp thiếu 40 rồi ba người nhận 50, đóng về 0. Xác minh từng SAC transfer bằng metadata; đối soát đủ tiền cho tổng nghĩa vụ, không đòi các quỹ khác phải rỗng.

Journal/checkpoint ở ngoài repo; replay dùng cùng hash, không chuyển thêm token. Kết quả chưa rõ hoặc XDR hết hạn: giữ journal và tra hash, không xóa để ép giao dịch mới. Bằng chứng công khai trong `infrastructure/stellar/settlement-proof.json`.

## Chữ ký gián đoạn

**Dừng chờ ký** dừng chờ trên web, không hủy phương án/quyền lợi on-chain. Hộp ký ẩn: theo [runbook iPhone](iphone-wallet.md). Sau Cancel thật có thể tiếp tục đúng thao tác. Muốn bỏ lượt chưa gửi: **Bỏ lượt ký chưa gửi**, chờ server xác nhận; lượt đã gửi/UNKNOWN chỉ đối soát. Không đổi ví/quỹ/ID/số tiền để retry.

Simulation đọc không gia hạn TTL. Index nhỏ của mã yêu cầu mở và tổng hoàn ứng tránh đọc toàn bộ lịch sử khi quyết toán. Persistent storage/snapshot gia hạn trên thao tác thật; vẫn cần khôi phục archive theo [runbook contract](fund-contract.md).

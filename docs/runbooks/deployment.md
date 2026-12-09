# Chạy bản demo qua HTTPS trên máy hiện tại

Phạm vi M9: Windows + Docker Desktop + Cloudflare Quick Tunnel, chủ dự án đã chọn ngày 02/12/2026. Không phải hosting luôn hoạt động; tắt máy/tunnel thì mất link, tạo tunnel mới sẽ đổi domain. Chỉ bật trong thời gian demo. Không bật Cloudflare Access lên từng request của link thử vì các lần trước đã gây vòng đăng nhập/chunk CORS.

## Khởi động

Tại thư mục TourPay, giữ `.env` đang có. Không ghi đè bằng file mẫu. Node/npm/Rust/Stellar CLI được khóa trong README; PostgreSQL và storage dùng volume bền vững, chỉ mở cổng loopback.

```powershell
docker compose --profile storage up -d postgres object-storage
npm ci
npm run db:migrate
docker compose --profile app --profile storage build be fe
docker compose --profile app --profile storage up -d be fe
docker compose ps
```

FE ở `http://localhost:3000`; API nội bộ Docker là `http://be:3001`; trình duyệt gọi `/api/backend/` cùng domain. BE trong container dùng S3 `http://object-storage:9000`, không phải cổng localhost của máy chủ. Storage ngoài Docker dùng `S3_ENDPOINT` trong `.env`; có thể cấu hình `TOURPAY_STORAGE_INTERNAL_URL` khi có S3 ngoài mạng Docker. Không đưa S3 secret/session secret vào biến `NEXT_PUBLIC_*`.

Nếu dùng Node production thay Docker app: `npm run build`, rồi hai terminal `npm run start --workspace=@tourpay/be` và `npm run start --workspace=@tourpay/fe`. Dừng app container trước để tránh trùng cổng. Docker PG/storage vẫn giữ nguyên.

```powershell
.\.local\tools\cloudflared.exe tunnel --url http://localhost:3000 --protocol http2 --no-autoupdate
```

Giữ terminal tunnel chạy. Lấy đúng URL HTTPS mới, thêm vào danh sách `FE_ADDITIONAL_ORIGINS` trong `.env` (phân cách dấu phẩy, giữ các origin local cần dùng), rồi:

```powershell
docker compose --profile app --profile storage up -d --force-recreate be
```

Với Node BE, khởi động lại BE sau sửa env. Không sửa NEXT_PUBLIC_API_URL thành một domain API tunnel riêng. Ví cần kết nối lại đúng domain HTTPS mới. Không sử dụng pairing QR hay session từ domain cũ.

## Kiểm tra trước gửi link

- `GET /api/backend/health/ready` trả ready/database connected; `GET /api/backend/v1/demo/config` trả Testnet, DEMOUSD và IDs đúng registry.
- Trang chủ, JS chunks, manifest/icon trả 200; nút WalletConnect mở pairing. Không cần ký bằng ví người dùng để thử tải trang.
- Đăng nhập, đọc lại chuyến đi cũ, xem hóa đơn bằng phiên thành viên, số dư/contract ledger và lịch sử. Báo thiếu lịch sử vẫn phải hiện nếu metadata cũ chưa phục hồi.
- Thử readiness sau restart BE/FE; dữ liệu PG và ảnh vẫn tồn tại. Không dùng `docker compose down -v`, `db push --force-reset` hay xóa `.local`/thư mục khóa để chạy lại.

Artifact M9 (lịch sử; bản đa tiền tệ hiện dùng ABI7, xem [runbook](multicurrency.md)): ABI6, contract `CANDOAYV5C7GZ5533NXPMOHKKFUHWVODMIDPT3IPAKRA4SO3NINUEX3I`, Wasm `71c1be72280ca1881d2c30cf26e33606f1fdff3bd09cb1dab3588cde983fb084`, SAC `CCQLO5SXR2P6M7TJD36P6RRHQB7DRATE7UL2LKKFIJM3K45NOVFQD2E5`. Registry và các deployment cũ ở `infrastructure/stellar/`; BE xác minh theo registry, không tự chấp nhận contract từ QR lạ. M9 giữ nguyên contract này và quỹ người dùng.

## Dừng và mở lại

Ctrl+C terminal tunnel; `docker compose --profile app stop fe be` dừng app. `docker compose stop postgres object-storage` dừng dữ liệu nhưng giữ volume. Mở lại theo bước khởi động. Chạy [backup](recovery.md) trước nâng phiên bản/migration; không tự động reset Testnet khi gặp lỗi cục bộ.

## Giữ địa chỉ cố định trên máy hiện tại

**Lựa chọn mới ngày 03/12/2026:** chủ dự án đã đăng ký `tourpay.xyz` và chọn chạy connector bằng Docker. Làm theo [hướng dẫn Docker Tunnel](cloudflare-docker.md), route **`app.tourpay.xyz` → HTTP `fe:3000`** khi connector nằm cùng mạng Compose. Các bước Windows service bên dưới là phương án host cũ, dùng `localhost:3000` vì connector chạy trực tiếp trên Windows.

M9 ban đầu dùng Quick Tunnel; bước vận hành sau M9 đã chuyển sang `https://app.tourpay.xyz` bằng Docker Tunnel và được chủ dự án xác nhận chạy đúng ngày 03/12/2026. Hướng dẫn tổng quát dưới đây giữ để tham khảo phương án connector trên Windows. Máy/Docker/tunnel vẫn phải chạy để app truy cập được. Muốn truy cập khi máy cá nhân đã tắt cần chuyển dịch vụ sang máy chủ hoạt động liên tục; mua domain riêng không làm app chạy 24/7.

1. Dùng domain đã sở hữu hoặc mua một domain phù hợp ngân sách. Nếu mua qua Cloudflare Registrar thì DNS dùng Cloudflare; nếu mua ở nhà đăng ký khác, thêm domain vào Cloudflare và cập nhật nameserver theo hướng dẫn. Kiểm tra cả giá đăng ký và gia hạn trước thanh toán. PWA không bắt buộc mua domain, nhưng phương án published hostname của Cloudflare này cần một domain trên Cloudflare.
2. Trong Cloudflare dashboard, vào **Networking → Tunnels → Create a tunnel**, đặt tên `tourpay-demo`. Chọn Windows và làm theo lệnh cài/chạy connector được dashboard cung cấp trên máy hiện tại. Lệnh có token là thông tin riêng: chạy trên máy, không lưu vào Git hoặc gửi qua chat.
3. Khi tunnel hiện Healthy, vào **Routes → Add route → Published application**. Dùng subdomain một cấp `app`, chọn domain của bạn; Service URL là **HTTP → localhost:3000** nếu connector chạy trên Windows host. Giữ path trống. Không route công khai trực tiếp PostgreSQL/S3 hoặc BE; API đi qua Next proxy đang có.
4. Thêm origin HTTPS chính xác, ví dụ `https://app.<ten-mien-cua-ban>`, vào `FE_ADDITIONAL_ORIGINS` trong `.env`, rồi recreate BE theo lệnh ở trên. Nếu Reown Project bật giới hạn domain/origin, cập nhật cùng hostname đó. Không chuyển API trình duyệt sang một tunnel/domain riêng.
5. Chạy checklist readiness, chunks, đăng nhập, hóa đơn và một giao dịch nhỏ trên domain mới; kết nối lại ví và cài lại PWA từ domain mới. Chỉ dừng Quick Tunnel cũ sau khi hostname mới đã qua kiểm tra. Giữ volume và dữ liệu cũ.
6. Có thể cài connector thành Windows service theo hướng dẫn Cloudflare và bật Docker Desktop khi đăng nhập để giảm thao tác mở lại. Vẫn kiểm tra chế độ sleep và tình trạng FE/BE sau khởi động; service của tunnel không tự khởi chạy Docker Desktop.

Nguồn hiện hành: [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), [tạo tunnel và published application](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/), [đăng ký domain](https://developers.cloudflare.com/registrar/get-started/register-domain/). Chủ dự án đã đăng ký `tourpay.xyz`; dịch vụ vẫn chạy trên máy hiện tại, chưa chuyển sang hosting/VPS trả phí.

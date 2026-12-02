# Kiểm tra mobile và PWA — TourPay M8

Thiết bị nghiệm thu mục tiêu: iPhone của chủ dự án, iOS 26.2 và Varial v1.31.30 theo thông tin đã cung cấp. **Ngày 02/12/2026, chủ dự án xác nhận đã cài trên iPhone, thanh toán QR từ PWA, thử Cancel/mất mạng/quay lại Varial và hoạt động đúng**. Các mục mở rộng chưa được báo riêng vẫn để trống; không coi toàn bộ checklist là đã thử thủ công. Desktop Edge được kiểm thử tự động; Android chưa nằm trong phạm vi nghiệm thu thiết bị của người dùng.

## Mở lại môi trường

Giữ `.env` hiện có, Docker volumes và cấu hình contract/asset. Trong PowerShell tại thư mục dự án:

```powershell
docker compose --profile storage up -d postgres object-storage
npm run db:generate
npm run db:migrate
npm run build
```

Terminal API: `npm run dev:be`. Terminal FE dùng bản đã build: `node node_modules/next/dist/bin/next start fe --hostname 127.0.0.1 --port 3100`. Mở [TourPay local](http://localhost:3100). Dừng FE trước khi build lại, khởi động lại sau build để tránh lỗi chunk.

iPhone cần **HTTPS hiện đang hoạt động**, không mở localhost của máy tính trên điện thoại. Tạo quick tunnel từ máy dev (dừng bằng Ctrl+C):

```powershell
.local/tools/cloudflared.exe tunnel --url http://127.0.0.1:3100 --protocol http2 --no-autoupdate
```

Executable này là công cụ local, không nằm trong Git. Nếu chưa có, cài cloudflared theo hướng dẫn chính thức. Copy đúng origin HTTPS mới vào `FE_ADDITIONAL_ORIGINS` của `.env`, giữ các origin local cần dùng và khởi động lại API. FE tiếp tục dùng API cùng origin `/api/backend`, không trỏ iPhone về localhost:3001. Kiểm tra `<HTTPS>/api/backend/health/ready` trước khi kết nối ví. Tunnel đổi URL thì phiên/PWA và kết nối ví của domain cũ không tự chuyển sang domain mới. Không dùng các URL cũ đã hết hiệu lực.

Nếu gặp 429 hoặc trang Access lặp đăng nhập, chưa coi tunnel dùng được; không tắt kiểm tra origin/CORS hoặc đưa secret vào frontend để sửa. Có thể nghiệm thu desktop local trong khi chuẩn bị lại HTTPS.

## Checklist trên Safari và app đã cài

- [x] Mở link HTTPS trong Safari thường, xem trang và **Cài ứng dụng**. Theo [hướng dẫn Apple cho iOS 26](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26): Chia sẻ → Thêm vào Màn hình chính → bật Mở dưới dạng ứng dụng web nếu có → Thêm.
- [ ] Mở biểu tượng TourPay: tên/icon đúng, không tràn ngang, chữ và nút dễ bấm. Cài app không tạo ví mới. Phiên của Safari và app có thể cần kết nối/đăng nhập riêng; không yêu cầu quét lại chỉ để xem dữ liệu khi phiên app còn hiệu lực.
- [ ] Chọn **Kết nối ví iPhone / WalletConnect**. Dùng lại ví Testnet của bạn. Nếu ví không hỗ trợ mở trực tiếp/dán mã, dùng cách chụp QR rồi đọc QR từ ảnh trong Varial mà bạn đã thử thành công. QR dùng để kết nối chứa thông tin phiên, không chia sẻ công khai.
- [ ] Đăng nhập, mở chuyến đi đã có, xem báo cáo/lịch sử và hồ sơ/thông báo. Địa chỉ/số tiền đúng; tải lại không thay đổi tiền.
- [x] Tạo một đơn QR Testnet nhỏ (ví dụ 1 DEMOUSD) bằng ví cửa hàng có trustline. Trong PWA đã cài, quét/đọc ảnh QR, tạo yêu cầu, cho hai thành viên khác duyệt rồi ký thanh toán từ PWA. Cửa hàng chỉ nhận một lần, quay lại đúng intent/hash. Dùng quỹ còn hoạt động/đủ tiền hoặc một quỹ thử mới.
- [ ] Với một thao tác Testnet nhỏ còn hợp lệ (góp quỹ đang hoạt động hoặc một lượt xác nhận), mở xem lại rồi ký; quay về PWA phải đối soát cùng intent/hash, không gửi hai lần. Có thể thử quyết toán bằng một quỹ mới nếu quỹ cũ đã đóng.
- [x] Thử Cancel trong ví: số tiền không đổi, có thông báo từ chối và cách tiếp tục. Hộp ký bị ẩn do bấm ra ngoài Varial là nhánh phục hồi bất thường: mở lại ví, Cancel yêu cầu cũ rồi tiếp tục đúng giao dịch. Không mặc định phải tắt/mở ví cho mọi lần ký.
- [x] Tắt mạng khi trang đã mở: có cảnh báo dữ liệu lần đọc trước; không mở ký/gửi giao dịch mới. Bật lại không tự chuyển tiền; làm mới và tự chọn thao tác. Lần đã broadcast có thể được mạng xác nhận trong lúc mất mạng, phải tra cùng hash trước khi thử lại.
- [ ] Mở cùng trình duyệt ở hai tab với hai ví khác nhau: tab cũ phải được yêu cầu đăng nhập lại khi xem/sửa dữ liệu riêng, không sửa hồ sơ ví của tab mới. Đăng xuất lúc offline rồi bật mạng/tải lại không tự đăng nhập bằng cookie cũ.
- [ ] Từ chối camera ở trang Quét QR: đọc ảnh QR/nhập dữ liệu QR vẫn dùng được. Không cần bật camera để xem báo cáo.
- [ ] Dùng Back qua QR/duyệt/quyết toán: không tự phát sinh giao dịch. Mở lại app sau chuyển qua ví vẫn giữ lượt giao dịch để đối soát.

Không có service worker hoặc queue offline trong M8. Vì vậy không cam kết mở một trang chưa tải khi mất mạng, và không cache API tiền/phiên/hóa đơn vào cache PWA.

Kết quả cần ghi: model iPhone, iOS/Varial thực tế, ngày thử, domain còn hiệu lực, các mục qua/lỗi và hash công khai của bài ký. Không ghi OTP, cookie, mã ghép WalletConnect, private key hoặc seed phrase vào biên bản.

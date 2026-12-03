# Cloudflare Tunnel cố định bằng Docker

Chủ dự án chọn connector Docker cho `app.tourpay.xyz` ngày 03/12/2026. Dùng cùng Compose/network với FE; Cloudflare route tới **HTTP `fe:3000`**, không phải `localhost:3000` bên trong container. BE, S3 và PostgreSQL giữ nội bộ. Connector cần kết nối Cloudflare thành công và DNS/certificate của domain hoạt động thì mới có HTTPS sử dụng được.

Tại lần thiết lập ngày 03/12/2026, container `tourpay-cloudflared-1` đã chạy và `/ready` trả 200 với bốn kết nối HTTP/2 tới Cloudflare. Token được mount read-only, không có trong environment/command và không mở cổng host. Chủ dự án đã lưu hostname; `https://app.tourpay.xyz` đã kiểm tra HTTPS/trang chủ/chunks/manifest/API readiness thành công. Browser Edge tự động mở được mã WalletConnect và hủy pairing, không ghi nhận page error. Báo cáo hai quỹ proof M9 được đọc qua PG/API/RPC thật ở 360/390/768/1440 px; hóa đơn cũ tải được bằng phiên QA có xác thực, khớp SHA-256, request không đăng nhập bị từ chối. Các phiên/chuyến đi QA được dọn riêng sau kiểm tra; không ký giao dịch tiền.

**Nghiệm thu ngày 03/12/2026:** sau hướng dẫn kiểm tra ví thật, dữ liệu/hóa đơn, thanh toán nhỏ và cài PWA ở domain mới, chủ dự án xác nhận “bản mới chạy đúng”. Không tự điền hash thanh toán hoặc thông tin thiết bị chưa được cung cấp. `app.tourpay.xyz` là địa chỉ bàn giao hiện tại; loại các origin `trycloudflare.com` khỏi allowlist và không dùng link tạm cũ cho triển khai này. Token vẫn ở file riêng ngoài Git. Thay đổi vận hành này không thực hiện M10.

## Token riêng trên máy

Trong Cloudflare, mở tunnel đã tạo, chọn Docker và Copy lệnh kết nối. Lưu **chỉ giá trị sau `--token`** vào:

```text
D:\LearnCode\videcode\TourPay\.local\cloudflared\tunnel-token.txt
```

File chỉ chứa token thật trên một dòng, UTF-8 không BOM; không chứa câu lệnh, dấu ngoặc kép hoặc `***`. Không gửi token vào chat/Git và không thêm vào `.env` chung vì BE đọc file env đó. `.local/` đã bị loại khỏi Git và Docker build context. Compose chỉ mount file này làm secret cho `cloudflared`; token không nằm trong command/environment của container. Không ghi đè file token đang sử dụng khi quay lại hướng dẫn.

## Khởi động

Từ thư mục gốc TourPay, với Docker Desktop đang chạy và file token đã lưu:

```powershell
docker compose --profile app --profile storage --profile tunnel up -d cloudflared
docker compose --profile app --profile storage --profile tunnel ps
docker compose --profile app --profile storage --profile tunnel logs --tail 30 cloudflared
```

Profile `tunnel` giữ connector không tự bật trong các lệnh app cũ. Phiên bản image khóa `2026.11.2`; dùng HTTP/2 như đường tunnel đã thử trên máy. Connector đợi FE healthy, tự restart trừ khi bị người dùng dừng, filesystem read-only và không mở cổng host. Metrics/readiness ở cổng 2000 chỉ trong mạng Docker; container Running chưa đủ chứng minh đã nối Cloudflare.

Kiểm tra kết nối thật bằng `/ready`, gọi từ FE vì image connector không có shell/curl:

```powershell
docker compose --profile app exec -T fe node -e "fetch('http://cloudflared:2000/ready').then(r=>{console.log('Tunnel readiness:',r.status);process.exit(r.ok?0:1)}).catch(()=>process.exit(1))"
```

Kỳ vọng 200 khi đã có kết nối tới Cloudflare. Kết quả này chưa thay kiểm tra domain/FE/API/đăng nhập.

## Cấu hình trên Cloudflare

Khi connector được phát hiện, bấm Continue rồi thêm Published application route:

| Trường | Giá trị |
| --- | --- |
| Subdomain | `app` |
| Domain | `tourpay.xyz` |
| Path | Để trống |
| Type | `HTTP` |
| URL | `fe:3000` |

Domain phải Active, nameserver tại nhà đăng ký phải khớp Cloudflare. Không thêm route cho cổng 3001/59000/55432. `https://app.tourpay.xyz` phải có trong `FE_ADDITIONAL_ORIGINS`; recreate BE sau sửa env. Next chuyển `/api/backend/*` tới `http://be:3001`, hóa đơn đi qua BE tới RustFS.

Kiểm tra trang chủ, `/api/backend/health/ready`, manifest/chunks; đăng nhập Testnet, xem dữ liệu/hóa đơn và thử một giao dịch nhỏ. Kết nối lại ví và cài PWA từ domain mới. Chỉ dừng Quick Tunnel cũ sau khi domain mới đã qua kiểm tra. Giữ volume/data; không chạy `down -v`.

## Dừng và chạy lại

```powershell
docker compose --profile tunnel stop cloudflared
# Mở lại với file token cũ, không cần tạo tunnel/domain mới:
docker compose --profile app --profile storage --profile tunnel up -d cloudflared
```

Máy và Docker/FE/BE vẫn cần chạy; restart policy của connector không tự khởi động Docker Desktop hoặc mọi dịch vụ còn lại. Cập nhật image bằng cách đổi phiên bản có chủ đích, pull và recreate riêng connector; thay token cần giữ kín file, recreate connector rồi kiểm tra lại. Không cài đồng thời Windows service với cùng mục tiêu nếu đã chọn Docker.

Nguồn chính thức: [Docker connector](https://developers.cloudflare.com/tunnel/get-started/), [token-file](https://developers.cloudflare.com/tunnel/reference/run-parameters/#token-file), [image release 2026.11.2](https://github.com/cloudflare/cloudflared/releases/tag/2026.11.2). Cấu hình Docker là bước vận hành sau commit M9, chưa tự commit thay đổi mới hoặc thực hiện M10.

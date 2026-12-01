# TourPay

Ví ngân sách du lịch theo nhóm trên Stellar testnet. FE Next.js responsive/PWA, BE NestJS REST API, PostgreSQL/Prisma và smart contract Rust/Soroban.

**Phạm vi hiện tại: Mốc 7 — quyết toán và đóng quỹ, đã được chủ dự án nghiệm thu ngày 01/12/2026.** Mốc 1–7 đã nghiệm thu; Mốc 7 kiểm thử thủ công bằng ví trình duyệt, Safari/PWA cho thao tác mới tiếp tục kiểm chứng ở TP19. Có phương án bất biến, mọi thành viên ký xác nhận, thu khoản thiếu riêng, từng ví tự nhận hoàn một lần rồi đóng về 0. **Tạo chuyến đi/quỹ mới ABI 6 để thử Mốc 7**; quỹ cũ và số dư giữ nguyên. [Kết quả và cách thử Mốc 7](docs/milestones/07-settlements.md), [chạy lại môi trường](docs/runbooks/settlements.md). Chưa bắt đầu Mốc 8.

## Chạy trên Windows / PowerShell

Yêu cầu: Node 24.22.3, npm 10.8.3+, Docker Desktop chạy Linux containers. Build contract cần Rust 1.95.0, target `wasm32v1-none`, Stellar CLI 30.0.1 và MSVC Build Tools. `rust-toolchain.toml` khóa phiên bản riêng cho dự án.

Trong thư mục dự án:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm ci
docker compose --profile storage up -d postgres object-storage
npm run db:migrate
npm run build:packages
```

Đặt các secret S3 riêng trong `.env` theo runbook trước khi bật storage. Chỉ copy `.env` nếu chưa có file này; không ghi đè cấu hình đang dùng. Database Docker TourPay sử dụng `localhost:55432`, tách khỏi PostgreSQL khác ở cổng 5432.

Mở hai terminal tại thư mục dự án:

```powershell
# Terminal 1
npm run dev:be
```

```powershell
# Terminal 2
npm run dev:fe
```

Mở [http://localhost:3000](http://localhost:3000) để kết nối ví Testnet. Trang kiểm tra nền tảng chuyển tới [http://localhost:3000/dev/health](http://localhost:3000/dev/health), phải hiển thị API `ready`, database `connected`. Health liveness: [http://localhost:3001/health](http://localhost:3001/health); readiness: [http://localhost:3001/health/ready](http://localhost:3001/health/ready).

Môi trường DEMOUSD được tạo/cấp bằng CLI vận hành, tách khỏi BE:

```powershell
npm run demo:setup
# Sau khi người dùng ký trustline trong app, thay G_PUBLIC_ADDRESS bằng địa chỉ công khai:
npm run demo:seed -- G_PUBLIC_ADDRESS
```

Đọc [hướng dẫn Testnet](docs/runbooks/testnet-setup.md) trước khi tạo lại môi trường; script không cấp lặp token đã ghi nhận. Máy khác cần tạo môi trường riêng với `npm run demo:setup:new`, không chép private key từ máy này. Varial iPhone/Safari và các thao tác quỹ đã được người dùng nghiệm thu ở Mốc 2–3; yêu cầu/duyệt/thanh toán và các bản sửa phục hồi giao diện Mốc 4 đã được nghiệm thu ngày 29/11/2026. Varial v1.31.30/iOS 26.2 có nhánh khôi phục hộp ký bị ẩn bằng đóng/mở lại ví và Cancel yêu cầu cũ, được ghi trong runbook. PWA cài đặt thuộc TP19.

## Kiểm tra code

```powershell
npm run lint
npm run typecheck
npm test
npm run test:database
npm run test:e2e --workspace=@tourpay/be -- transactions
npm run build
cargo test -p tourpay
stellar contract build
```

`npm test` chạy kiểm thử tiền/chia chi phí, cấu hình, adapter, luồng giao dịch FE và signed envelope. Các test e2e cần PostgreSQL local, tạo schema riêng và dọn đúng schema đó, không reset bảng ứng dụng. Không chạy nhiều tiến trình Vitest đồng thời trên Windows vì chúng dùng chung cache. Contract có kiểm thử auth, thành viên, góp tiền, yêu cầu/phiên bản, giữ tiền, thanh toán đúng một lần, cách ly quỹ và rollback. Chạy toàn bộ DB/API bằng `npm run test:e2e --workspace=@tourpay/be`.

## Dừng dịch vụ

Dùng `Ctrl+C` tại hai terminal FE/BE, sau đó `docker compose stop postgres`. Khởi động lại với `docker compose up -d postgres`. Không dùng `docker compose down -v` nếu muốn giữ dữ liệu.

## Cấu trúc

```text
fe/                Next.js + Tailwind + TanStack Query
be/                NestJS + Prisma/PostgreSQL
contracts/tourpay/ Rust + Soroban, quỹ/thành viên/góp/duyệt/chi
packages/          shared-types và validators
infrastructure/    Docker và cấu hình hạ tầng
docs/              Yêu cầu, kế hoạch và hướng dẫn nghiệm thu
```

Docker FE/BE được cấu hình ở profile `app`; cách chạy được mô tả trong [hướng dẫn phát triển](docs/development.md). Chạy local bằng Node là đường mặc định trong Mốc 1.

**Thiết kế duy nhất khi triển khai UI nghiệp vụ:** [TourPay Mobile - Quỹ du lịch + QR Demo](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478), áp dụng cho desktop/mobile/PWA. Không dùng bản Figma web cũ.

- [Tài liệu dự án](docs/README.md)
- [Kế hoạch coding](docs/superpowers/plans/2026-11-27-tourpay-implementation.md)
- [Hướng dẫn phát triển và phiên bản](docs/development.md)
- [Nghiệm thu Mốc 1](docs/milestones/01-foundation.md)
- [Kiểm chứng và nghiệm thu Mốc 2](docs/milestones/02-wallet-testnet.md)

- [Nghiệm thu Mốc 3: chuyến đi, quỹ và góp tiền](docs/milestones/03-trips-funds.md)

- [Mốc 6: cửa hàng, quét QR và nghiệm thu](docs/milestones/06-merchant-qr-payments.md)

- [Mốc 7: quyết toán và đóng quỹ — đã nghiệm thu](docs/milestones/07-settlements.md)

# TourPay

Ví ngân sách du lịch theo nhóm trên Stellar testnet. FE Next.js responsive/PWA, BE NestJS REST API, PostgreSQL/Prisma và smart contract Rust/Soroban.

**Phạm vi hiện tại: Mốc 1 - nền tảng.** Trang FE chỉ kiểm tra kết nối; chưa có đăng nhập ví, góp quỹ, phê duyệt hoặc thanh toán. Không coi scaffold contract là contract quản lý tiền đã hoàn thành.

## Chạy trên Windows / PowerShell

Yêu cầu: Node 24.22.3, npm 10.8.3+, Docker Desktop chạy Linux containers. Build contract cần Rust 1.95.0, target `wasm32v1-none`, Stellar CLI 30.0.1 và MSVC Build Tools. `rust-toolchain.toml` khóa phiên bản riêng cho dự án.

Trong thư mục dự án:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm ci
docker compose up -d --wait postgres
npm run db:migrate
npm run build:packages
```

Chỉ copy `.env` nếu chưa có file này; không ghi đè cấu hình đang dùng. Database Docker TourPay sử dụng `localhost:55432`, tách khỏi PostgreSQL khác ở cổng 5432.

Mở hai terminal tại thư mục dự án:

```powershell
# Terminal 1
npm run dev:be
```

```powershell
# Terminal 2
npm run dev:fe
```

Mở [http://localhost:3000](http://localhost:3000). Trang kiểm tra phải hiển thị API `ready`, database `connected`. Health liveness: [http://localhost:3001/health](http://localhost:3001/health); readiness có truy vấn DB: [http://localhost:3001/health/ready](http://localhost:3001/health/ready).

## Kiểm tra code

```powershell
npm run lint
npm run typecheck
npm test
npm run test:database
npm run build
cargo test -p tourpay
stellar contract build
```

`npm test` chạy kiểm thử tiền/chia chi phí và cấu hình, không cần database. `npm run test:database` cần PostgreSQL local; tạo schema kiểm thử riêng và xóa đúng schema đó khi xong, không reset bảng ứng dụng. Contract Mốc 1 chỉ có hàm đọc phiên bản, chưa có kiểm thử nghiệp vụ quỹ.

## Dừng dịch vụ

Dùng `Ctrl+C` tại hai terminal FE/BE, sau đó `docker compose stop postgres`. Khởi động lại với `docker compose up -d postgres`. Không dùng `docker compose down -v` nếu muốn giữ dữ liệu.

## Cấu trúc

```text
fe/                Next.js + Tailwind + TanStack Query
be/                NestJS + Prisma/PostgreSQL
contracts/tourpay/ Rust + Soroban scaffold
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

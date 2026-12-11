# TourPay

Ví ngân sách du lịch theo nhóm trên Stellar testnet. FE Next.js responsive/PWA, BE NestJS REST API, PostgreSQL/Prisma và smart contract Rust/Soroban.

**Địa chỉ demo hiện tại: [https://app.tourpay.xyz](https://app.tourpay.xyz)** — Cloudflare Tunnel trong Docker, được chủ dự án xác nhận chạy đúng ngày 03/12/2026. Máy và Docker vẫn cần hoạt động. [Chạy lại tunnel, token riêng và cấu hình domain](docs/runbooks/cloudflare-docker.md).

**Phạm vi hiện tại: Mốc 9 đã được chủ dự án kiểm thử và nghiệm thu thành công ngày 02/12/2026.** Mốc 8 — lịch sử, báo cáo, hồ sơ/thông báo và PWA đã nghiệm thu ngày 02/12/2026. Mốc 1–9 đã nghiệm thu chức năng. M8 giữ nguyên contract, token và quỹ cũ. [Biên bản và bài thử M8](docs/milestones/08-history-ui-pwa.md), [iPhone/PWA và chạy lại](docs/runbooks/mobile-checklist.md), [nguồn và độ phủ giao diện](docs/ui-coverage.md). Bản demo HTTPS và bàn giao Mốc 9 đã nghiệm thu: [biên bản M9](docs/milestones/09-demo-handoff.md). Đối chiếu đầy đủ các frame Figma chưa truy cập được và điểm nhỏ về nút hoàn thành hướng dẫn vẫn được ghi riêng, không coi là đã khắc phục.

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

Tài sản hiện tại cho quỹ mới là **USDC Circle trên Stellar Testnet**. Mở [hướng dẫn USDC](docs/runbooks/usdc-testnet.md): từng ví tự ký **Cho phép nhận USDC**, nhận token ở [Circle Faucet](https://faucet.circle.com/), rồi tạo chuyến đi mới. DEMOUSD cũ và USDC là hai tài sản riêng; số dư/lịch sử quỹ cũ không được đổi tên hoặc quy đổi. `demo:seed` không phát hành được USDC và sẽ hướng dẫn dùng faucet.

Các lệnh DEMOUSD dưới đây dành cho môi trường demo legacy, được tạo/cấp bằng CLI vận hành, tách khỏi BE:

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

## Vận hành demo Mốc 9

- [Kịch bản demo và cách chạy proof riêng](docs/demo-script.md)
- [Ma trận kiểm thử T01–T30 và loại bằng chứng](docs/test-matrix.md)
- [Chạy lại Docker + HTTPS tạm](docs/runbooks/deployment.md)
- [Sao lưu và phục hồi DB/chứng từ](docs/runbooks/recovery.md)
- [TTL, restore và dấu chống trả trùng](docs/runbooks/ttl-restore.md)

Các quỹ M9 giữ ABI6; bản đa tiền tệ cho chuyến đi mới dùng ABI7 theo [runbook](docs/runbooks/multicurrency.md). Asset USDC Testnet giữ nguyên; các ID và Wasm hash nằm trong runbook deployment và registry `infrastructure/stellar/`. M9 không thêm private key vào BE và không xóa quỹ cũ.

## Đa tiền tệ VND/THB

[Luồng và vận hành đa tiền tệ](docs/runbooks/multicurrency.md) · [Nghiệm thu Gate A2](docs/milestones/fx-multicurrency.md). Chuyển tiền/quyết toán vẫn dùng USDC Testnet; nạp/rút ngân hàng mô phỏng thuộc giai đoạn B.

Nạp USDC bằng tài khoản VND/THB mô phỏng (B1): [hướng dẫn vận hành](docs/runbooks/simulated-ramps.md). Feature mặc định tắt; operator chỉ ký/gửi với `--execute`, backend không giữ khóa reserve.

Gate C (toàn vòng nạp → góp quỹ → QR → quyết toán → rút): [kịch bản nghiệm thu](docs/milestones/simulated-ramps-c.md) · [phục hồi vào bản sao riêng](docs/runbooks/simulated-ramps-recovery.md). VND/THB vẫn là mô phỏng; chưa kết nối ngân hàng hay MoneyGram thật.

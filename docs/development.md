# Môi trường phát triển TourPay

## Phiên bản khóa cho Mốc 1

| Công cụ / thư viện | Phiên bản |
| --- | --- |
| Node / npm | 24.22.3 / 10.8.3 |
| TypeScript | 5.9.3 |
| Next.js / React | 16.4.6 / 19.3.1 |
| NestJS | 12.6.3 |
| Prisma / pg adapter | 7.10.1 |
| Rust | 1.95.0 |
| soroban-sdk | 30.0.0 |
| Stellar CLI | 30.0.1 |
| PostgreSQL container | 17-alpine |
| Docker / Compose đã dùng | 28.5.1 / 2.40.0 |

Dependency JS/Rust khóa bằng `package-lock.json`/`Cargo.lock`; dùng `npm ci`, không tự đổi major khi cài. Prisma 7 dùng `prisma/schema.prisma`, cấu hình URL tại `be/prisma.config.ts`, generated client CommonJS tại `be/src/generated/prisma` và `@prisma/adapter-pg`. Không dùng hướng dẫn Prisma 8 để chạy migration của dự án này.

`fe/next-env.d.ts` do Next.js tự sinh, không theo dõi trong Git. `dev`, `build` hoặc `next typegen` sẽ tạo lại file này; script typecheck FE chạy `next typegen` trước TypeScript để vẫn dùng được trên checkout mới. Không cần commit lại file khi chuyển giữa dev/build.

Rust 1.100.0 có trên máy gặp lỗi metadata `core` trong derive `thiserror` của dependency Soroban; cùng source đã build/test được bằng 1.95.0. Pin chỉ áp dụng cho dự án, không thay default Rust của máy. Cài bằng `rustup toolchain install 1.95.0 --profile minimal --component rustfmt --target wasm32v1-none` nếu máy chưa có.

## Biến môi trường

Copy `.env.example` thành `.env` ở gốc, chỉ khi chưa có. `DATABASE_URL` và `FE_ORIGIN` bắt buộc. `PORT` mặc định 3001; cấu hình được kiểm tra khi BE khởi động. Chỉ cho phép network passphrase testnet. Contract/SAC IDs để trống ở Mốc 1, sẽ được điền sau khi triển khai testnet; giá trị giả không được coi là ID đã deploy.

`NEXT_PUBLIC_API_URL` là URL trình duyệt truy cập BE; tuyệt đối không đưa password/secret vào biến `NEXT_PUBLIC_*`. Trong container BE, database host là `postgres:5432`; trên máy người dùng là `localhost:55432`. Tài khoản và password mẫu chỉ dùng cho database local, không dùng production.

## Database và migration

```powershell
docker compose up -d --wait postgres
npm run db:generate
npm run db:migrate
npm run db:status --workspace=@tourpay/be
npm run test:database
```

Các model nền: User, Session, WalletChallenge, Trip, TripMember, TransactionIntent, ChainEvent, SyncCursor. Chưa có API CRUD nghiệp vụ hoặc bảng đóng góp/chi tiêu; sẽ bổ sung ở mốc sở hữu chức năng. ID quỹ và ledger lớn không đi qua JS number; DB dùng Decimal nguyên/BigInt phù hợp. Không coi membership metadata là quyền chi on-chain.

Tests database dùng schema `tourpay_test_<uuid>` trong database local `tourpay`. Migration được chạy hai lần để kiểm tra áp dụng lặp an toàn; schema ứng dụng `public` không bị reset. Chỉ chạy test này với database dev riêng đã cấu hình.

## Docker profile app

Dừng FE/BE Node nếu đang chiếm cổng 3000/3001, sau đó:

```powershell
docker compose --profile app up -d --build
```

BE container chạy migration trước khi khởi động. Truy cập cùng URL localhost như đường Node. Dừng bằng `docker compose --profile app stop`. Volume PostgreSQL được giữ; không dùng `down -v` để dọn thử nghiệm.

## Kiểm tra thủ công cơ bản

`/health` là liveness API; `/health/ready` xác nhận API truy vấn được PostgreSQL. FE gọi trực tiếp NestJS qua TanStack Query và hiển thị readiness. Nếu BE dừng, FE phải hiện chưa kết nối thay vì giả trạng thái thành công.

Mốc 1 chưa deploy contract, chưa kết nối ví, chưa triển khai giao diện Figma/PWA. Các source folders cho chức năng tương lai chỉ được thêm khi có code sở hữu trách nhiệm đó, tránh tạo module rỗng gây hiểu lầm.

## Nguồn cấu hình

- [NestJS với Prisma](https://docs.nestjs.com/recipes/prisma)
- [Prisma 7 generator CommonJS và pg adapter](https://www.prisma.io/docs/orm/v7/prisma-schema/overview/generators)
- [Stellar smart contract Rust](https://developers.stellar.org/docs/build/smart-contracts/getting-started/hello-world)

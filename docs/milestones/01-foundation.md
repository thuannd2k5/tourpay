# Mốc 1 - Nền tảng dự án

**Trạng thái:** Đã được người dùng nghiệm thu trong chat và cho phép bắt đầu Mốc 2. Nội dung dưới đây là biên bản bàn giao tại thời điểm hoàn thành Mốc 1; tiến độ mới xem [Mốc 2](02-wallet-testnet.md).

**Phạm vi:** TP01, TP02, TP03 trong [kế hoạch coding](../superpowers/plans/2026-11-27-tourpay-implementation.md). Thực hiện trên nhánh `codex/moc-1-nen-tang`, ngay tại thư mục dự án TourPay.

Sau kiểm tra, các tiến trình FE/BE do agent khởi động và container app QA đã dừng để bạn có thể tự chạy trong terminal của mình; database TourPay được giữ nguyên. Dependencies và `.env` local đã được chuẩn bị trên máy này.

## Đã làm

| Phần | Kết quả |
| --- | --- |
| Repository | npm workspaces `fe`, `be`, `packages/*`; root scripts build/lint/typecheck/test; lockfiles và cấu hình môi trường mẫu |
| FE | Next.js + TypeScript, Tailwind, TanStack Query; trang kiểm tra FE → NestJS → PostgreSQL, nút thử lại, trạng thái chưa kết nối |
| BE | NestJS; `/health` liveness; `/health/ready` truy vấn DB; CORS theo origin FE; kiểm tra cấu hình lúc khởi động |
| Database | PostgreSQL Docker riêng, Prisma 7, migration tám model nền; unique wallet/member/transaction/event, quan hệ khóa ngoại |
| Kiểu và tính tiền | Amount dạng chuỗi số nguyên, tính bằng bigint; parse/format, chia đều theo cent, phần dư theo thứ tự thành viên; kiểm tra tổng phần chia và người ngoài nhóm |
| Contract | Rust/Soroban scaffold có hàm đọc `version`, build được Wasm; chưa có logic giữ/góp/chi quỹ |
| Docker | Database mặc định; profile `app` có FE/BE, chờ health đúng thứ tự; không cần Redis |
| Tài liệu | README gốc, hướng dẫn phát triển, hướng dẫn nghiệm thu và cập nhật tiến độ kế hoạch |

Trang FE hiện tại là trang kiểm tra nền tảng, **chưa phải giao diện nghiệp vụ theo Figma**. Khi code UI ở mốc tiếp theo chỉ dùng file `taFuWMPNXpu50xQrlI26dg` cho desktop/mobile/PWA.

## Đã kiểm chứng

| Kiểm tra | Kết quả |
| --- | --- |
| `npm test` | 47 kiểm thử đạt: 35 tiền/chia chi phí; 5 cấu hình; 7 chặn database test trỏ sai nơi |
| `npm run test:database` | 4 kiểm thử PostgreSQL thật đạt; schema test riêng được dọn đúng phạm vi; migration chạy lại vẫn giữ bản ghi đã tạo |
| `npm run lint`, `npm run typecheck`, `npm run build` | Đạt |
| `cargo test -p tourpay`, `cargo fmt --check` | Đạt; scaffold hiện có 0 kiểm thử nghiệp vụ, không coi là đã kiểm thử contract quỹ |
| `stellar contract build` | Đạt; Wasm chỉ export `version`, chưa deploy testnet |
| `npm audit --audit-level=low` | Không còn vulnerability được npm audit báo tại thời điểm kiểm tra |
| Chạy local bằng Node | Browser kiểm tra kết nối thật và nút thử lại; 390 px / 1440 px không tràn ngang, không có page error |
| Docker profile app | Build FE/BE, container healthy, kiểm tra browser và readiness trên cổng QA riêng 3010/3011; database dùng chung volume dev, không xóa dữ liệu |
| Review độc lập | Đã xử lý lỗi mảng thành viên thưa gây thiếu phần tiền, nạp root `.env` của FE, guard database test và lệnh setup ghi đè `.env` |

Các kiểm tra trên do agent thực hiện; chưa đánh dấu người dùng đã nghiệm thu. Không phải kết quả T01–T30 của toàn dự án.

## Cấu hình đã điều chỉnh

- Database TourPay dùng **55432** trên host vì 5432 đang được PostgreSQL khác dùng; không dừng/sửa database đó.
- Dự án pin **Rust 1.95.0**: Rust 1.100.0 trên máy gặp lỗi metadata trong dependency Soroban, cùng source build/test được bằng 1.95.0. Không đổi Rust default của máy.
- Prisma **7.10.1** giữ `schema.prisma` như cấu trúc đã chốt. CLI migration không tự dùng database fallback nếu thiếu `DATABASE_URL`; generate client vẫn làm được khi chưa có DB.
- Pin transitive `effect`/`esbuild` bản đã vá trong package overrides; `package-lock.json` ghi phiên bản thực tế.
- Chưa cần Contract ID/SAC ID: để trống. Kiểm tra hiện tại chỉ chặn định dạng ID sai rõ ràng; xác minh StrKey/checksum và ID đã deploy được thực hiện khi tích hợp Stellar ở Mốc 2.
- Các thay đổi bootstrap TP01–TP03 được bàn giao thành một commit nền tảng để workspace/dependency/schema cùng chạy được khi checkout.

## Bạn chạy thử như sau

Nếu [http://localhost:3000](http://localhost:3000) đang mở được và hiển thị `API: ready · Database: connected`, có thể bắt đầu từ bước 3. Không mở thêm một bản FE/BE trên cùng cổng khi dịch vụ đang chạy.

### 1. Khởi động database và áp dụng migration

Mở PowerShell tại **thư mục gốc TourPay**:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --wait postgres
npm run db:migrate
```

Nếu đây là máy mới/chưa có dependencies, chạy `npm ci` và `npm run build:packages` trước khi chạy FE/BE. Docker Desktop phải hoạt động.

**Mong đợi:** PostgreSQL healthy; migration applied hoặc không còn migration cần áp dụng. Lệnh chạy lại không xóa dữ liệu.

### 2. Khởi động backend và frontend

Terminal 1 tại gốc:

```powershell
npm run dev:be
```

Terminal 2 tại gốc:

```powershell
npm run dev:fe
```

Giữ hai terminal chạy. Nếu báo cổng đã được dùng, kiểm tra URL hiện tại trước; không dừng tiến trình khác khi chưa biết nó thuộc dự án nào.

### 3. Kiểm tra trên trình duyệt

1. Mở [API liveness](http://localhost:3001/health): phải thấy `{"status":"ok"}`.
2. Mở [API readiness](http://localhost:3001/health/ready): phải thấy `{"status":"ready","database":"connected"}`.
3. Mở [TourPay](http://localhost:3000): thấy trang Mốc 1 và `API: ready · Database: connected`.
4. Bấm **Kiểm tra lại**: vẫn trở về trạng thái kết nối thành công.
5. Thu nhỏ cửa sổ hoặc dùng chế độ màn hình điện thoại: nội dung và nút không tràn ngang.

### 4. Kiểm tra nhánh mất kết nối

Nếu FE/BE đang được agent khởi động nền, bỏ qua việc bấm `Ctrl+C` ở terminal mới vì nó không dừng tiến trình đang chạy nền. Để tự thử nhánh này, hãy dùng các dịch vụ bạn tự khởi động ở bước 2 sau khi dịch vụ hiện tại đã dừng.

1. Ở terminal BE của bạn, bấm `Ctrl+C`.
2. Trên FE, bấm **Kiểm tra lại**: phải thấy thông báo chưa kết nối được.
3. Chạy lại `npm run dev:be`; đợi API khởi động xong.
4. Bấm **Kiểm tra lại**: trở về trạng thái kết nối thành công.

Không dùng nhánh này để thử giao dịch hoặc ví: Mốc 1 chưa có những chức năng đó.

### 5. Chạy kiểm thử tự động

Terminal thứ ba tại gốc:

```powershell
npm test
npm run test:database
npm run lint
npm run typecheck
```

**Mong đợi:** 47 unit tests và 4 database tests đạt; lint/typecheck không có lỗi. Tránh chạy database tests đúng lúc máy đang build/pull Docker rất nặng; nếu lỗi kết nối, kiểm tra `docker compose ps` và readiness rồi chạy lại sau khi database healthy.

Có thể kiểm tra build riêng:

```powershell
npm run build
cargo test -p tourpay
stellar contract build
```

Dừng FE dev của bạn trước khi production build để tránh hai tiến trình cùng ghi `.next`. Build Rust lần đầu có thể tải nhiều dependencies. Kết quả contract lúc này chỉ là scaffold, chưa phải nghiệm thu chức năng góp/chi.

### 6. Dừng khi thử xong

`Ctrl+C` ở terminal FE/BE của bạn; database dừng bằng `docker compose stop postgres`. Không dùng `down -v` nếu muốn giữ volume dữ liệu.

## Phản hồi nghiệm thu

- [ ] Người dùng mở được trang FE và cả hai URL health.
- [ ] Nút kiểm tra lại và bố cục desktop/mobile hoạt động như mô tả.
- [ ] Người dùng chạy được các kiểm tra cần thiết, không có lỗi chưa giải quyết.

Nếu có lỗi: gửi lệnh hoặc thao tác đã làm, thông báo lỗi và kết quả mong đợi. Che password/token; không gửi private key hoặc seed phrase. Agent sửa trong Mốc 1 và hướng dẫn kiểm tra lại.

Khi bạn xác nhận chạy tốt **và yêu cầu qua Mốc 2**, agent mới tiếp tục.

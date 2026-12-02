# TourPay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Có thể dùng superpowers:subagent-driven-development khi chủ dự án chọn cách thực hiện bằng subagent; chưa mặc định thực hiện theo cách đó.

**Goal:** Xây TourPay chạy đầu cuối trên Stellar testnet: thành viên góp DEMOUSD, duyệt chi, thanh toán cửa hàng bằng QR và quyết toán, có FE responsive/PWA và NestJS API.

**Architecture:** Một Next.js FE phục vụ desktop/mobile, gọi NestJS REST API. PostgreSQL/Prisma và S3 lưu dữ liệu ngoài chuỗi; một Soroban contract quản lý nhiều quỹ và kiểm soát tiền. Người dùng ký bằng ví riêng; BE chuẩn bị/theo dõi giao dịch, không giữ khóa người dùng.

**Tech Stack:** Next.js, TypeScript, Tailwind CSS, TanStack Query, PWA; NestJS, PostgreSQL, Prisma; Rust/Soroban, Stellar SDK, DEMOUSD classic asset + SAC; Docker/Compose. Redis/BullMQ, worker riêng và CI/CD nâng cao bổ sung khi cần.

**Spec:** [Tổng hợp dự án và yêu cầu v1.3](../../TourPay_Tong_hop_du_an_va_yeu_cau.md).

**Nguồn thiết kế duy nhất:** [TourPay Mobile - Quỹ du lịch + QR Demo](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478), file key `taFuWMPNXpu50xQrlI26dg`, node bắt đầu `2:478`. Dùng bản này cho cả desktop, mobile và PWA. Bản Figma web cũ không dùng để coding hoặc lập danh sách màn hình. Desktop được điều chỉnh bố cục responsive từ bản Mobile này, giữ hệ thống thành phần, màu sắc và luồng chức năng.

**Ngày lập:** 27/11/2026. **Trạng thái:** Mốc 1 (TP01–TP03) đã được người dùng nghiệm thu. Mốc 2 (TP04–TP06) đã nghiệm thu theo yêu cầu bắt đầu Mốc 3 ngày 28/11/2026. Mốc 3 (TP07–TP08) đã được chủ dự án nghiệm thu sau khi góp quỹ thành công, từ chối ký và tải lại giữ nguyên số dư; Mốc 4 (TP09–TP11) đã được chủ dự án nghiệm thu ngày 29/11/2026 sau khi kiểm tra bản sửa giao diện cuối; Mốc 5 (TP12) đã được chủ dự án nghiệm thu ngày 29/11/2026 sau khi thử hóa đơn/hoàn ứng và bản sửa xem/tải trên trình duyệt/điện thoại. Xem [Mốc 1](../../milestones/01-foundation.md) và [biên bản Mốc 2](../../milestones/02-wallet-testnet.md).

## Quy trình thực hiện và nghiệm thu từng mốc

Quy trình do chủ dự án yêu cầu: chỉ thực hiện một mốc coding tại một thời điểm. Sau khi hoàn thành phần triển khai và tự kiểm tra trong mốc, bàn giao để chủ dự án chạy thử; chỉ chuyển sang mốc tiếp theo khi chủ dự án xác nhận chạy tốt và yêu cầu chuyển mốc. Quy tắc này áp dụng cho cả lần triển khai đầu và lần quay lại sau khi sửa lỗi.

1. Triển khai các task thuộc mốc hiện tại; tự chạy những kiểm tra phù hợp và xử lý lỗi phát hiện được trước khi bàn giao.
2. Báo cáo những phần đã làm, thay đổi chính, file liên quan, kết quả kiểm tra đã chạy và phần chưa kiểm chứng. Không ghi kiểm thử thủ công của người dùng là đã đạt khi người dùng chưa thử.
3. Cung cấp hướng dẫn chạy thử cụ thể: điều kiện môi trường, thư mục chạy lệnh, lệnh khởi động, URL cần mở, tài khoản/ví demo nếu có, từng thao tác, kết quả mong đợi và cách dừng dịch vụ khi cần. Với mốc hạ tầng chưa có UI, hướng dẫn kiểm tra health/build/database/contract tương ứng.
4. Ghi mốc ở trạng thái `Chờ người dùng nghiệm thu`, dừng công việc triển khai và chờ phản hồi. Không tự thực hiện task của mốc sau; im lặng hoặc hết thời gian chờ không phải là nghiệm thu. Người dùng báo chạy tốt nhưng chưa yêu cầu chuyển mốc thì chỉ ghi nhận nghiệm thu.
5. Nếu người dùng báo lỗi, khắc phục trong mốc hiện tại, chạy lại kiểm tra liên quan và gửi hướng dẫn kiểm tra lại. Không chuyển mốc trong khi lỗi của mốc hiện tại chưa được giải quyết.
6. Khi người dùng xác nhận chạy tốt và yêu cầu qua mốc tiếp, ghi mốc hiện tại đã nghiệm thu rồi bắt đầu đúng mốc tiếp theo trong kế hoạch.

Mỗi lần bàn giao có bốn phần: **Đã làm**, **Đã kiểm tra**, **Bạn chạy thử như sau**, **Kết quả mong đợi và trạng thái nghiệm thu**. Hướng dẫn chỉ yêu cầu public key hoặc thông tin lỗi đã che dữ liệu nhạy cảm; không yêu cầu người dùng gửi private key/seed phrase.

Tình trạng hiện tại: **Mốc 1–5 đã nghiệm thu.** Bằng chứng ở [Mốc 3](../../milestones/03-trips-funds.md) và [Mốc 4](../../milestones/04-requests-payments.md). Mốc 5 đã được chủ dự án nghiệm thu và cho phép commit. Xem [Mốc 5](../../milestones/05-receipts-reimbursements.md).

## Global Constraints

- Chỉ Stellar testnet; góp/chi/hoàn quỹ phải chuyển token thật trên mạng thử nghiệm. Ngân hàng/MoneyGram tiếp tục mô phỏng.
- Một contract TourPay quản lý nhiều quỹ theo `fund_id`; cách ly số dư và khoản giữ giữa các quỹ.
- DEMOUSD có 7 chữ số thập phân; đầu vào tiền tối đa 2 chữ số. `0,01 DEMOUSD = 100.000` đơn vị nhỏ nhất; không dùng số thực tính tiền.
- Quỹ có 3–10 thành viên; demo 4 người. Từng người ký tham gia; khóa danh sách khi kích hoạt, trước lần góp đầu tiên.
- Hai thành viên khác người tạo duyệt; hai địa chỉ riêng biệt; một ví một lượt/phiên bản; không cần góp tối thiểu để được duyệt.
- Phê duyệt gắn với quỹ, token, số tiền, người nhận, phần chia, đơn QR và hạn dùng. Đổi nội dung thì mất hiệu lực duyệt cũ và giải phóng tiền giữ.
- Yêu cầu thường có hạn 24 giờ; đơn QR có hạn 15 phút. Kiểm tra hạn ở contract khi duyệt và khi chi.
- Đạt lượt duyệt thứ hai mới giữ tiền; không đủ tiền khả dụng thì lượt cuối chưa hoàn tất. Hủy/từ chối/hết hạn phải cho giải phóng khoản giữ.
- Một lượt từ chối đóng yêu cầu. Người tạo được hủy trước thanh toán; mọi thành viên hợp lệ được thực hiện yêu cầu đủ duyệt.
- Thành công chuyển token mới ghi đã thanh toán. Đơn đã trả không được trả lần hai, kể cả từ quỹ khác.
- Hoàn ứng và hoàn quỹ là hai nghiệp vụ; chi phí chỉ phân bổ một lần theo khoản chi. Tất cả thành viên xác nhận phương án quyết toán; thu đủ nợ rồi mới hoàn quỹ.
- Không có quyền trưởng nhóm/admin bỏ qua phê duyệt, tự rút quỹ hoặc nâng cấp contract đang giữ quỹ trong demo.
- Backend, database, cache và queue không phải nguồn quyết định quyền chuyển tiền. Không lưu private key thành viên tại BE hoặc repository.
- Một FE responsive/PWA; NestJS là API nghiệp vụ dùng chung. Không xây lại API nghiệp vụ bằng Next.js Route Handlers.
- Chỉ triển khai giao diện theo file Figma `taFuWMPNXpu50xQrlI26dg`; desktop/mobile/PWA dùng chung nguồn này. Không lấy màn hình hoặc component từ bản Figma web cũ.
- Redis/BullMQ và worker riêng không bắt buộc bản đầu; vẫn phải có đối soát giao dịch và quản lý TTL.

## Review Focus

| Điều kiện dễ bị bỏ sót | Hành vi phải có | Task sở hữu kiểm thử |
| --- | --- | --- |
| Đổi ví hoặc đổi mạng khi đang mở form | Hủy ngữ cảnh ký cũ, xóa dữ liệu riêng của ví trước, yêu cầu kiểm tra lại | TP04, TP07 |
| Đã broadcast nhưng API timeout hoặc BE khởi động lại | Lưu hash trước khi gửi; tra hash cũ; không tạo giao dịch tiền mới để retry mù | TP06, TP17 |
| Hai yêu cầu cùng lấy số dư cuối, hoặc hai quỹ cùng trả một đơn | Chỉ giao dịch hợp lệ đầu tiên thành công; giao dịch sau đọc lại trạng thái, không âm quỹ/trả trùng | TP10, TP13 |
| Token được gửi thẳng vào địa chỉ contract ngoài hàm góp | Không tự ghi góp cho bất kỳ nhóm nào; không cho nhóm khác tiêu số tiền không được hạch toán | TP08 |
| Tệp hóa đơn hoặc liên kết thuộc chuyến đi khác | Từ chối upload/download trái quyền; không công khai hóa đơn qua URL vĩnh viễn | TP12 |

---

## 1. Cách chia giai đoạn và thứ tự thực hiện

Ba giai đoạn lớn trong spec được chia thành mười mốc coding. Hoàn thành đầu ra của một mốc rồi mới đi tiếp phần phụ thuộc; không chờ vẽ xong toàn bộ màn hình mới thử giao dịch blockchain.

| Mốc | Thuộc giai đoạn lớn | Trọng tâm | Task | Đầu ra nghiệm thu |
| --- | --- | --- | --- | --- |
| 1 | Nền tảng | Repository, môi trường, kiểu dữ liệu | TP01–TP03 | FE/BE chạy local, database chạy, contract build/test, tiền không dùng float |
| 2 | Nền tảng | Ví, DEMOUSD và đường giao dịch thử | TP04–TP06 | Đọc đúng ví/mạng, ký được, theo dõi được một giao dịch testnet |
| 3 | Nghiệp vụ | Phiên người dùng, chuyến đi và thành viên | TP07–TP08 | Bốn người tham gia, kích hoạt quỹ và góp 400 token thật |
| 4 | Nghiệp vụ | Yêu cầu chi, duyệt và thanh toán | TP09–TP11 | Hai người duyệt, giữ tiền, chi đúng một lần, chia chi phí đúng |
| 5 | Nghiệp vụ | Hóa đơn và hoàn ứng | TP12 | Minh nhận lại 40 tiền ứng; không nhân đôi chi phí |
| 6 | Nghiệp vụ | Cửa hàng và QR | TP13–TP14 | Cửa hàng tạo đơn; app quét; quỹ trả 40; cửa hàng nhận đúng một lần |
| 7 | Nghiệp vụ | Quyết toán và hoàn quỹ | TP15–TP16 | Tất cả xác nhận, thu thiếu, hoàn đúng từng người, đóng quỹ |
| 8 | Nghiệp vụ | Hoàn thiện các màn hình và PWA | TP17–TP19 | Lịch sử/báo cáo, trạng thái lỗi, hồ sơ/thông báo, desktop/mobile và cài PWA |
| 9 | Nghiệp vụ / bàn giao | Kiểm thử tích hợp, vận hành và deploy demo | TP20–TP21 | T01–T30 đạt, diễn demo đầu cuối, có tài liệu và bằng chứng explorer |
| 10 | Tối ưu khi cần | Queue, pipeline và giám sát nâng cao | TP22 | Nền tảng tác vụ nền ổn định khi thực sự có nhu cầu |

**Đường phụ thuộc chính:** TP01 → TP02/TP03 → TP04–TP06 → TP07/TP08 → TP09–TP11 → TP12–TP14 → TP15/TP16 → TP17–TP21. TP22 không chặn bàn giao demo nếu chưa cần queue.

UI được làm dần trong từng task nghiệp vụ. Có thể chuẩn bị layout và component khi contract đang được xây, nhưng màn hình tiền chỉ nghiệm thu sau khi đã nối và kiểm chứng giao dịch thật.

## 2. Quy ước triển khai dùng cho kế hoạch

Các tên file/API/hàm dưới đây là lựa chọn tổ chức để lập trình, không thay thế quy tắc nghiệp vụ đã chốt. Nếu phải đổi tên, cập nhật cả kiểu dùng chung, adapter FE/BE và kiểm thử trong cùng một task.

### 2.1. Workspace và file chính

| Đường dẫn | Trách nhiệm |
| --- | --- |
| `package.json`, `package-lock.json` | npm workspaces `fe`, `be`, `packages/*`; scripts chung, phiên bản dependency đã kiểm chứng |
| `Cargo.toml`, `Cargo.lock`, `rust-toolchain.toml` | Rust workspace chứa `contracts/tourpay`; toolchain tương thích Soroban đã khóa |
| `.env.example`, `.gitignore`, `README.md` | Biến cấu hình mẫu, loại secrets/build artifacts, hướng dẫn local |
| `fe/src/app/` | Layout, route theo các feature; không chứa backend nghiệp vụ |
| `fe/src/features/<feature>/`, `fe/src/components/` | UI theo nghiệp vụ và component dùng chung |
| `fe/src/services/api-client.ts`, `wallet-adapter.ts` | NestJS HTTP client và giao tiếp ví |
| `be/src/modules/<module>/` | Controller/service cho auth, trips, funds, expenses, requests, merchants, settlements, reports, notifications |
| `be/src/blockchain/` | Prepare/submit/reconcile, đọc contract, event projector |
| `be/prisma/schema.prisma`, `be/prisma/migrations/` | Schema PostgreSQL và migration; khóa Prisma tương thích cấu trúc này |
| `be/src/storage/`, `be/src/queue/` | S3 adapter; tác vụ nền khi bổ sung |
| `contracts/tourpay/src/lib.rs` | Entry points của contract; gọi module nghiệp vụ, không dồn tất cả logic vào một file |
| `contracts/tourpay/src/{types,storage,auth,funds,requests,orders,settlements,events,error}.rs` | Tách logic contract theo trách nhiệm |
| `contracts/tourpay/src/tests/` | Unit/integration trong môi trường test Soroban, có kiểm tra auth thực |
| `packages/shared-types/src/`, `packages/validators/src/` | DTO/enum và kiểm tra tiền, chia chi phí, QR dùng chung FE/BE |
| `infrastructure/docker/`, `docker-compose.yml` | FE/BE/PostgreSQL local; object storage local khi cần; Redis tùy chọn |
| `infrastructure/stellar/`, `docs/runbooks/` | Scripts môi trường testnet và quy trình vận hành, không lưu secret |

### 2.2. Kiểu dữ liệu và interface liên kết

| Interface | Định nghĩa mục tiêu |
| --- | --- |
| `AtomicAmount` | Chuỗi số nguyên không dấu ở JSON, ví dụ `"4000000000"` là 400 DEMOUSD; chuyển sang `bigint` khi tính trong TS, `i128` có kiểm tra ở Rust |
| `FundId`, `RequestId`, `SettlementId` | Chuỗi biểu diễn `u64` ở API; không chuyển qua JS `number` |
| `WalletSession` | `{ address: string; networkPassphrase: string }` |
| `WalletAdapter` | `connect(): Promise<WalletSession>`; `signTransaction(xdr: string, networkPassphrase: string): Promise<string>`; `signMessage(message: string): Promise<string>`; `disconnect(): Promise<void>` |
| `PreparedTransaction` | `{ intentId: string; unsignedXdr: string; networkPassphrase: string; expiresAt: string }` |
| `ChainAction` | Discriminated union `{ action, input }`; action là tên ABI mutation ở mục 2.3 chuyển sang UPPER_SNAKE_CASE, input theo kiểu DTO của chính mutation đó; map dùng chung trong `packages/shared-types/src/transactions.ts`, runtime schema ở `packages/validators/src/transactions.ts` |
| `TransactionView` | `{ intentId: string; txHash: string \| null; status: TxStatus; errorCode: string \| null }` |
| `TxStatus` | `PREPARED`, `SUBMITTED`, `PENDING`, `SUCCESS`, `FAILED`, `UNKNOWN`, `EXPIRED`; `UNKNOWN` không cho tự động gửi giao dịch tiền mới |
| `FundState` | `DRAFT`, `ACTIVE`, `SETTLING`, `CLOSED` |
| `RequestState` | `PENDING`, `APPROVED`, `PAID`, `REJECTED`, `CANCELLED`, `EXPIRED` |
| `RequestInput` | `{ fundId, recipient, amountAtomic, allocations, kind, orderRef?, expenseId? }`; token lấy từ cấu hình quỹ, không tin nhãn token FE |
| `Allocation` | `{ memberAddress: string; amountAtomic: AtomicAmount }`; không trùng ví, chỉ thành viên, tổng bằng khoản chi |
| `OrderRef` | `{ merchantAddress: string; orderId: string }`; nằm trong ngữ cảnh network + TourPay contract |
| `SettlementEntry` | `{ memberAddress, contributionAtomic, expenseAtomic, netAtomic, debtPaidAtomic, refundPaidAtomic }`; `netAtomic` được phép âm |

**API tiền:** chỉ dùng chuỗi số nguyên chuẩn hóa, cấm dạng exponent, số âm ở khoản góp/chi, số vượt phạm vi và số không chia hết cho 100.000. `netAtomic` là ngoại lệ được phép âm vì biểu diễn nghĩa vụ quyết toán. Thứ tự thành viên để chia cent dư là thứ tự đã khóa trên contract.

### 2.3. Nhóm API và contract

- Metadata: `GET/PATCH /v1/me`, `GET/POST /v1/trips`, `GET/PATCH /v1/trips/:tripId`, `POST /v1/uploads/presign`, `POST /v1/expenses`.
- Phiên: `POST /v1/auth/challenge`, `POST /v1/auth/verify`, `POST /v1/auth/logout`.
- Đọc on-chain/index: `GET /v1/funds/:fundId`, `/contributions`, `/requests`, `/settlement`; `GET /v1/orders/:merchant/:orderId`; `GET /v1/transactions/:intentId`.
- Chuẩn bị hành động: `POST /v1/transaction-intents` nhận `action` và input kiểu hóa. Ví dụ `CONTRIBUTE`, `APPROVE_REQUEST`, `EXECUTE_REQUEST`, `CREATE_ORDER`, `CONFIRM_SETTLEMENT`; BE chỉ cho các hàm/contract được phép, không nhận XDR hoặc contract tùy ý để ký hộ.
- Gửi giao dịch đã ký: `POST /v1/transaction-intents/:intentId/submit` nhận `{ signedXdr }`; so khớp nội dung với intent trước khi gửi, lưu hash, chống gửi lại khác nội dung.
- Contract ABI đề xuất: `create_fund`, `invite_member`, `accept_invite`, `activate_fund`, `contribute`; `create_request`, `revise_request`, `approve_request`, `reject_request`, `cancel_request`, `expire_request`, `execute_request`; `create_order`; `start_settlement`, `confirm_settlement`, `pay_settlement_debt`, `claim_refund`, `close_fund`; getter theo ID.
- Mỗi hàm thay đổi trạng thái nhận `actor: Address`, kiểm tra `actor.require_auth()` và quyền phù hợp; actor phải được ràng buộc vào input ký. Constructor nhận token SAC được phép. Hạn thường/QR được contract đặt, không để FE kéo dài tùy ý.

## 3. Checklist chi tiết theo từng task

### Mốc 1 — Nền tảng

### TP01: Khởi tạo workspace và môi trường chạy local

**Files:** tạo các tệp gốc ở bảng 2.1, `fe/package.json`, `be/package.json`, `be/src/main.ts`, `be/src/health/health.controller.ts`, `fe/src/app/page.tsx`, `contracts/tourpay/Cargo.toml`, `contracts/tourpay/src/lib.rs`, `infrastructure/docker/{fe,be}.Dockerfile`, `docker-compose.yml`, `docs/development.md`.

**Interfaces:** cung cấp `GET /health -> { status: "ok" }`; FE local cổng 3000, BE 3001, PostgreSQL 5432. Tên workspace `@tourpay/fe`, `@tourpay/be`, `@tourpay/shared-types`, `@tourpay/validators`.

- [x] Kiểm tra Node/npm/Rust/Stellar CLI/Docker; chọn bộ phiên bản tương thích và ghi vào `docs/development.md`, lockfiles và toolchain. Khóa Prisma hỗ trợ `be/prisma/schema.prisma`; không lấy lệnh migration khác major để dùng lẫn.
- [x] Tạo workspace theo spec; cấu hình env mẫu, CORS theo FE origin và scripts `dev:fe`, `dev:be`, `build`, `lint`, `typecheck`, `test` ở gốc. Không thêm Redis bắt buộc.
- [x] Chạy `docker compose up -d postgres`, `npm run dev:be`, `npm run dev:fe`; mở FE và gọi `GET http://localhost:3001/health` phải trả `status=ok`.
- [x] Chạy `npm run build`, `npm run lint`, `npm run typecheck`, `cargo test -p tourpay`, `stellar contract build`; phải thành công. Đây là kiểm tra khởi tạo, chưa là kiểm thử nghiệp vụ.
- [x] Nếu chưa có Git, khởi tạo repository và commit phần scaffold cùng tài liệu hướng dẫn; không commit `.env` hoặc secret ví.

### TP02: Tiền, kiểu dùng chung và quy tắc chia chi phí

**Files:** `packages/shared-types/src/{money,funds,requests,transactions,settlements}.ts`, `packages/validators/src/{money,allocations,qr}.ts`, `packages/validators/src/money.test.ts`, `packages/validators/src/allocations.test.ts`.

**Interfaces:** `parseMoney(input: string): AtomicAmount`; `formatMoney(amount: AtomicAmount): string`; `splitEven(amount: AtomicAmount, orderedMembers: string[]): Allocation[]`; `validateAllocations(amount, allocations, members): void`. Các kiểu theo bảng 2.2.

- [x] Viết test thất bại: `parseMoney("10.01") === "100100000"`; từ chối `"1.001"`, `"1e3"`, số âm, chuỗi rỗng. Chia 10,00 cho A/B/C phải ra 3,34/3,33/3,33; tổng vẫn 10,00.
- [x] Chạy `npm run test --workspace=@tourpay/validators` để thấy thiếu implementation; viết tối thiểu bằng `bigint`, kiểm tra tổng/địa chỉ/phạm vi, không dùng float cho tiền.
- [x] Kiểm thử tiền vượt `Number.MAX_SAFE_INTEGER`, phần chia trùng ví, người ngoài nhóm và tổng sai; tất cả bị xử lý đúng.
- [x] Chạy lại test, `npm run typecheck`, rồi commit. Validator TS hỗ trợ UX/API; Rust sẽ kiểm tra độc lập ở TP09.

### TP03: Database nền và cấu hình môi trường

**Files:** `be/prisma/schema.prisma`, `be/prisma/migrations/`, `be/src/database/{database.module,prisma.service}.ts`, `be/src/config/env.ts`, `be/test/database.e2e-spec.ts`.

**Interfaces:** `PrismaService` cung cấp kết nối DB; schema nền `User`, `Session`, `WalletChallenge`, `Trip`, `TripMember`, `TransactionIntent`, `ChainEvent`, `SyncCursor`. Unique wallet public key; unique network + transaction hash + event index cho projector.

- [x] Viết test DB: hai user không thể dùng cùng ví; intent/event trùng không tạo bản ghi mới; dữ liệu một trip không gắn nhầm trip khác.
- [x] Tạo migration; lưu tiền dạng decimal nguyên đủ rộng hoặc chuỗi kiểm tra, không dùng float; không dùng DB số thực làm tiền.
- [x] Cấu hình `DATABASE_URL`, `FE_ORIGIN`, `STELLAR_NETWORK_PASSPHRASE`, `STELLAR_RPC_URL`, `TOURPAY_CONTRACT_ID`, `DEMOUSD_SAC_ID` và biến S3 mẫu. Validate cấu hình thiếu/sai từ lúc khởi động.
- [x] Cung cấp script `npm run db:migrate --workspace=@tourpay/be` dùng đúng CLI Prisma đã khóa; chạy trên DB trống rồi chạy lại không phá dữ liệu. Chạy `npm run test:e2e --workspace=@tourpay/be -- database` và commit.

### Mốc 2 — Ví và đường giao dịch thật

### TP04: Adapter ví và giao diện kết nối

**Files:** `fe/src/services/{wallet-adapter,stellar-wallet-adapter}.ts`, `fe/src/features/wallet/{wallet-provider,connect-wallet,network-guard}.tsx`, `fe/src/features/wallet/wallet.test.tsx`, `docs/wallet-integration.md`.

**Interfaces:** thực hiện `WalletAdapter` ở bảng 2.2; cung cấp ví/mạng hiện hành cho form. Chọn và khóa adapter theo SDK ví đang hỗ trợ; có thể thử ví extension trước, nhưng phải chứng minh đường ký trên mobile trước TP19.

- [x] Viết test giả lập người dùng từ chối kết nối/ký, sai mạng và đổi tài khoản giữa form; không gọi submit, xóa ngữ cảnh cũ.
- [x] Implement connect/address/network/disconnect/sign, hiển thị số dư và nhãn testnet; không xin seed phrase.
- [x] Kiểm tra thật một lần ký trên desktop và một thiết bị mobile mục tiêu; ghi tên ví/SDK/cách kết nối vào tài liệu. QR kết nối ví và QR đơn hàng là hai luồng riêng. Desktop extension và Chrome desktop + WalletConnect tới Varial iPhone đã có hash trustline/SAC trong biên bản; Safari là mục riêng bên dưới.
- [x] Chạy `npm run test --workspace=@tourpay/fe -- wallet`, build FE; commit sau khi adapter có bằng chứng ký thật. Không thay bằng mock khi ghi nhận mốc này hoàn thành.

**Bằng chứng hiện tại:** trustline và SAC transfer bằng extension người dùng đã thành công; Varial iPhone qua WalletConnect trên Chrome máy tính cũng đã ký trustline và chuyển SAC. Người dùng xác nhận chuyển từ Safari trên chính iPhone, từ chối ký và tải lại/phục hồi đều đạt. Số dư mới nhất 995, đã xác nhận có lần chủ động ký thêm 1 DEMOUSD ngoài bài thử từ chối/tải lại. Đã đối chiếu/chỉnh trình bày các frame ví bằng token/component MCP và prototype trực tiếp; chủ dự án đã yêu cầu bắt đầu Mốc 3 ngày 28/11/2026, tương ứng nghiệm thu Mốc 2. Phiên bản iOS/Varial cụ thể chưa cung cấp, ghi rõ là thiếu thông tin khi bàn giao. Xem [biên bản Mốc 2](../../milestones/02-wallet-testnet.md) và [đối chiếu Figma](../../design/02-wallet-figma-review.md).

**Bổ sung thực thi TP04 — iPhone, 28/11/2026:** Chủ dự án dùng iPhone, đã tạo ví Varial Mobile và gửi public key `GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D`; Horizon xác nhận có 10.000 XLM Testnet. Tiếp tục phạm vi ký mobile của TP04, không chuyển Mốc 3.

- [x] Tạo `fe/src/services/walletconnect-port.ts`, bọc WalletConnect SignClient 2.26.1 qua `WalletPort` hiện có; chỉ chấp nhận session `stellar:testnet`, một địa chỉ được chọn và method ký XDR. Không gọi sign-and-submit; BE tiếp tục sở hữu submit/đối soát. Ký message là khả năng adapter, chưa thêm đăng nhập TP07. Chọn SignClient để kiểm soát hủy đúng pairing topic; UniversalProvider 2.26.1 có `abortPairingAttempt()` là no-op.
- [x] Test trước: session Mainnet, thiếu method, từ chối/cancel, đổi account/session, phản hồi ký sai source/body/chữ ký đều bị chặn; kết quả pairing trễ không tái kết nối sau cancel. Session WC chỉ cho biết chain được cấp quyền; kiểm tra chữ ký cho đúng Testnet/source và để ví kiểm tra active network mỗi lần ký. Không tuyên bố WC đọc được active network như extension.
- [x] Thêm lựa chọn “Ví điện thoại / WalletConnect” và panel QR/copy connection URI trong `fe/src/features/wallet/`; hủy kết nối đang chờ, xử lý URI hết hạn, xóa URI sau kết nối/hủy. Giữ foundations từ Figma đã chọn, không coi panel mới đã đối chiếu đủ frame. Giữ cache/intent riêng theo ví; dùng khóa context hiện có và yêu cầu ký mới ở retry mobile chưa được BE nhận; không lưu signed XDR mobile để extension tái dùng.
- [x] Khóa dependency chính xác, cấu hình `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` trống trong env mẫu; khi có ID thật mới chạy relay. Không dùng Project ID của ví dụ hoặc tài khoản người khác. SDK tải động khi chọn mobile; build SSR không khởi tạo relay.
- [x] Chạy unit/DB/typecheck/lint/build và browser desktop/mobile trong vòng triển khai mobile; sau chỉnh trình bày chạy lại FE43/lint/build và browser320/390/700/1440. Ký thật bằng iPhone qua QR desktop và Safari trên chính điện thoại đã được kiểm chứng, hash/user report trong biên bản. PWA cài đặt đầy đủ tiếp tục TP19.
- [x] Ghi hash trustline, seed và transfer của ví iPhone, tên ví Varial, SDK/cách kết nối, Chrome/Safari đã thử. Người dùng dùng ảnh QR từ Safari để kết nối Varial, không có ô dán URI trên phiên bản đã chụp. Phiên bản iOS/Varial cụ thể chưa được cung cấp, không suy đoán; bổ sung vào thông tin thiết bị khi bàn giao.
- [x] Đối chiếu phạm vi màn ví Mốc 2 với Figma 2:198/2:233/2:268, chỉnh thẻ/nút/kiểu chữ/trạng thái lỗi; lưu ảnh và giới hạn nguồn dữ liệu trong biên bản đối chiếu. Chờ nghiệm thu bản trình bày mới.

**Chẩn đoán thực tế:** iPhone từng pair nhưng chặn ký với “Untrusted Transaction Domain” từ `http://localhost:3000`. Mã Varial chỉ chấp nhận HTTPS tại kiểm tra hostname của request. Không thay metadata sang domain giả để né kiểm tra. Đã thêm kiểm tra HTTPS trước pairing và proxy `/api/backend/*` để Safari không gọi localhost trên điện thoại. Tunnel giới hạn email gặp lặp đăng nhập; chủ dự án đã cho phép link công khai tạm cho buổi test. Trustline/transfer iPhone trên Chrome máy tính và chuyển từ Safari đã thành công qua HTTPS; hướng dẫn ở [runbook iPhone](../../runbooks/iphone-wallet.md).

### TP05: DEMOUSD và bộ ví demo

**Files:** `infrastructure/stellar/{setup-demo-asset,seed-demo-wallets}.ts`, `infrastructure/stellar/demo-public-config.example.json`, `docs/runbooks/testnet-setup.md`.

**Interfaces:** script tạo/cấp tài sản ghi config công khai gồm network, issuer, SAC ID, public keys An/Linh/Minh/Vy/cửa hàng; không ghi secret. Số dư cấp ban đầu đủ chạy kịch bản; mỗi người chỉ góp 100 trong demo chính.

- [x] Chuẩn bị tài khoản issuer/distributor vận hành riêng và năm ví demo; cấp XLM test, trustline và DEMOUSD. Ví cửa hàng nhận tiền là ví riêng, không dùng issuer làm người nhận đơn.
- [x] Deploy/xác định SAC, kiểm tra symbol/issuer/network; đọc lại số dư bằng RPC/SDK và explorer.
- [x] Chạy lại setup phải nhận diện tài nguyên đã có, không tự phát hành thêm hoặc reset ví đang có giao dịch mà không nêu rõ chế độ.
- [x] Ghi các transaction hash/public IDs và cách tạo lại môi trường sau testnet reset; commit scripts/config mẫu, giữ secrets ngoài repo.

### TP06: Chuẩn bị, ký, gửi và đối soát giao dịch

**Files:** `be/src/blockchain/{transaction-intents.service,stellar-gateway,transaction-reconciler}.ts`, `be/src/modules/transactions/{transactions.controller,transactions.module}.ts`, `be/test/transactions.e2e-spec.ts`, `fe/src/hooks/use-transaction.ts`.

**Interfaces:** `prepare(actor: string, action: ChainAction): Promise<PreparedTransaction>`; `submit(intentId: string, signedXdr: string): Promise<TransactionView>`; `reconcile(intentId: string): Promise<TransactionView>`; API mục 2.3.

- [x] Viết test: signed XDR khác recipient/amount/action bị từ chối; gửi lại cùng intent trả cùng hash; timeout sau broadcast giữ `UNKNOWN/PENDING`, không tạo intent tiền mới.
- [x] Implement build/simulate/fee/expiry, lưu intent; xác minh signed payload khớp unsigned intent. Tính và lưu hash trước broadcast; polling/reconcile cập nhật theo kết quả chain.
- [x] Viết test BE restart sau khi mạng nhận giao dịch: đọc intent/hash trong DB, tra lại và chỉ ghi thành công một lần. Chưa dùng BullMQ; dùng tác vụ NestJS có cursor/khóa DB, không dựa vào bộ nhớ tiến trình.
- [x] Chạy `npm run test:e2e --workspace=@tourpay/be -- transactions`; trình diễn qua adapter một giao dịch chuyển DEMOUSD thử với ví nguồn ký, không dùng khóa BE. Commit.

### Mốc 3 — Người dùng, chuyến đi, quỹ và góp tiền

### TP07: Phiên ký bằng ví, metadata chuyến đi và danh sách thành viên

**Files:** `be/src/modules/auth/{auth.controller,auth.service,session.guard}.ts`, `be/src/modules/trips/{trips.controller,trips.service}.ts`, `be/test/{auth,trips}.e2e-spec.ts`, `fe/src/features/{auth,trips}/`, `fe/src/services/api-client.ts`.

**Interfaces:** challenge trả `{ challengeId, message, expiresAt }`; verify nhận `{ challengeId, address, signature }`; `TripService.create(owner, input): Promise<TripView>`; list/detail chỉ cho người có quyền. Metadata không tự tạo quyền on-chain.

- [x] Viết test nonce dùng một lần, hết hạn sau 5 phút, sai domain/network/address bị từ chối; user A không đọc/sửa trip riêng của B. Năm phút là mặc định triển khai phiên đề xuất, không đổi hạn yêu cầu chi.
- [x] Implement xác minh chữ ký bằng thư viện ví/Stellar phù hợp, challenge ràng buộc domain/network/address; session cookie HttpOnly, kiểm tra origin cho request thay đổi và CORS chính xác. Áp dụng SessionGuard cho API metadata riêng tư, prepare/submit/tra intent; chỉ chủ intent được truy cập, địa chỉ actor phải khớp ví phiên. Không coi connect ví là đã đăng nhập.
- [x] Làm onboarding/kết nối, danh sách/tạo/chi tiết chuyến đi, thông tin thành viên; đổi ví phải kết thúc phiên cũ và xóa cache user cũ.
- [x] Chạy `npm run test:e2e --workspace=@tourpay/be -- auth`, `-- trips`; kiểm tra hai phiên trình duyệt không lộ dữ liệu; commit.

### TP08: Contract quỹ/thành viên/góp tiền và UI quỹ đầu tiên

**Files:** `contracts/tourpay/src/{lib,types,storage,auth,funds,events,error}.rs`, `contracts/tourpay/src/tests/funds.rs`, `be/src/blockchain/{fund-reader,event-projector}.ts`, `be/src/modules/funds/`, `fe/src/features/funds/`, `fe/src/app/trips/[tripId]/page.tsx`.

**Interfaces:** `create_fund(env, actor, fund_id)`, `invite_member(env, actor, fund_id, member)`, `accept_invite(env, actor, fund_id)`, `activate_fund(env, actor, fund_id)`, `contribute(env, actor, fund_id, amount: i128)`; getter `get_fund -> FundView`. Constructor lưu SAC được phép.

- [x] Viết test Rust T01/T02/T03/T17/T19/T20/T21: 2 hoặc 11 người không kích hoạt; chưa ký tham gia không đủ điều kiện; sau kích hoạt không đổi người; tiền nhóm A không vào nhóm B.
- [x] Implement contract gọi SAC để chuyển góp từ ví actor có auth; chỉ ghi nhận khi chuyển thành công. Chặn 0/âm/quá 2 số lẻ/overflow. Hạch toán per-fund, không lấy toàn bộ số dư contract làm tiền của một quỹ. `fund_id` đã tồn tại không được tạo đè; chỉ ví trưởng nhóm của đúng quỹ được mời/kích hoạt, người được mời tự ký chấp nhận.
- [x] Thêm test gửi token thẳng contract: không tự cộng contribution/balance nhóm nào, vẫn đọc được chênh lệch để đối soát; không có hàm admin tự rút phần chênh.
- [x] Kiểm tra auth bằng ca thiếu chữ ký/sai actor; không chỉ dựa toàn bộ test vào `mock_all_auths`. Chạy `cargo test -p tourpay funds`, `stellar contract build` rồi deploy testnet bản dùng cho luồng này.
- [x] Nối BE đọc/project event; FE mời/tham gia/kích hoạt/góp tiền. Trip metadata được tạo ở trạng thái draft; chỉ gắn quỹ/kích hoạt thành công sau khi xác minh giao dịch tạo quỹ, không coi việc INSERT Trip là đã có quỹ on-chain. Chạy 4 người góp 100 → quỹ 400 DEMOUSD thật. Ghi hash/balance, commit.

**Kết quả Mốc 3:** TP07 checkpoint `95f5efb`; Rust 12 tests, unit 137 tests, DB/API 35 tests; proof on-chain và giới hạn demo ở biên bản Mốc 3. Chủ dự án đã nghiệm thu thủ công ngày 28/11/2026: 3 ví thật mỗi ví góp100, quỹ300; từ chối ký và tải lại không đổi số dư. Mốc 4 được triển khai riêng bên dưới theo yêu cầu tiếp theo của chủ dự án.

### Mốc 4 — Duyệt chi và chuyển tiền

### TP09: Yêu cầu chi, phiên bản nội dung và chia tiền

**Files:** `contracts/tourpay/src/{requests,types,storage,error}.rs`, `contracts/tourpay/src/tests/requests.rs`, `be/src/modules/requests/`, `packages/shared-types/src/requests.ts`, `fe/src/features/requests/request-form.tsx`.

**Interfaces:** `create_request(env, actor, fund_id, request_id, input)`; `revise_request(env, actor, fund_id, request_id, input)`; `get_request(fund_id, request_id) -> RequestView`. `RequestView` có version, expiry, approval addresses và allocations. Revision giữ request ID, tăng version, thay toàn bộ nội dung được duyệt.

- [x] Viết test T03/T08/T09/T22/T28: ngoài nhóm tạo bị chặn; phần chia sai/trùng/người ngoài bị chặn; đổi recipient/amount/token/quỹ/phần chia/đơn/hạn không giữ duyệt. Quỹ/token cố định của request không được sửa chéo: tạo request mới nếu đổi quỹ/token.
- [x] Implement input/type/error, hạn thường `created_at + 24 giờ`; revision tạo hạn mới theo quy tắc contract, không cho FE nhập hạn tùy ý. Không cho sửa request đã PAID hoặc trạng thái kết thúc; tạo request khác khi cần.
- [x] Làm form chi trực tiếp, chia đều/tùy chỉnh, tóm tắt trước ký; hiển thị version và phần chịu chi từng người. Kiểm tra độc lập ở Rust dù FE đã validate.
- [x] Chạy `cargo test -p tourpay requests` và test validator TP02; kiểm tra 10,00 chia ba người giữ tổng; commit.

### TP10: Hai lượt duyệt, giữ trước tiền, từ chối/hủy/hết hạn

**Files:** `contracts/tourpay/src/requests.rs`, `contracts/tourpay/src/tests/approvals.rs`, `be/src/modules/requests/`, `fe/src/features/requests/{approval-panel,request-detail}.tsx`.

**Interfaces:** `approve_request(env, actor, fund_id, request_id, expected_version)`, `reject_request(...)`, `cancel_request(...)`, `expire_request(...)`. Mutation kiểm tra phiên bản; hàm expire nhận actor hợp lệ để xử lý release khi thời gian đã qua. `available = accounted_balance - reserved`.

- [x] Viết test T04–T07/T21/T23–T25: cấm tự duyệt/trùng ví; thành viên góp 0 vẫn được duyệt; hai người khác đạt ngưỡng; sai version/hết hạn bị chặn.
- [x] Implement lượt thứ hai kiểm tra tiền khả dụng trước khi chốt approval/reserve; thiếu tiền thì không lưu lượt cuối. Reject/cancel/expire/revise giải phóng đúng một lần, không đổi số dư thực tế.
- [x] Test quỹ 100, A=80 đủ duyệt, B=40 không hoàn tất lượt cuối; hủy A giải phóng 80; hai giao dịch cùng cạnh tranh số dư chỉ request được chain xử lý hợp lệ trước giữ tiền.
- [x] FE hiển thị số dư tổng/đã giữ/khả dụng, ai duyệt, lý do từ chối và countdown theo timestamp chain. Không tự mở chi vì đồng hồ máy chưa hết hạn.
- [x] Chạy `cargo test -p tourpay approvals`, test FE approval panel và commit.

### TP11: Thực hiện thanh toán và ghi nhận chi phí

**Files:** `contracts/tourpay/src/requests.rs`, `contracts/tourpay/src/tests/payments.rs`, `be/src/blockchain/event-projector.ts`, `fe/src/features/requests/{execute-payment,payment-receipt}.tsx`.

**Interfaces:** `execute_request(env, actor, fund_id, request_id, expected_version)`; sự kiện payment có fund/request/version/recipient/amount; allocation gắn một `expense_id` duy nhất và không ghi lặp.

- [x] Viết test T06/T10/T13/T26: mọi thành viên hợp lệ có thể thực hiện request đủ duyệt; ngoài nhóm/thiếu auth bị chặn; request đã trả không thực hiện lại.
- [x] Implement kiểm tra quyền/version/trạng thái/hạn/reserve và chuyển SAC; thành công giảm balance và reserve tương ứng, ghi chi phí một lần. Transfer lỗi rollback, không PAID/không ghi chi/không mất khoản giữ trước đang hợp lệ.
- [x] Nối FE/BE pipeline TP06; thanh toán khách sạn 120 từ quỹ 400 → 280, kiểm tra cả ví nhận và ledger. Không thử lại intent tiền mới khi trạng thái chưa rõ.
- [x] Chạy `cargo test -p tourpay payments`, test projector idempotency; lưu bằng chứng testnet rồi commit. Đây là mốc hoàn thành lõi demo đầu tiên.

**Kết quả kỹ thuật Mốc 4:** Rust 27; unit 193 (102 FE + 56 BE + 35 validators); DB/API 47; lint/typecheck/build/Wasm đạt; proof vận hành 400 → 280, cửa hàng +120. Immutable v3 dùng quỹ mới; registry giữ v2 và không đổi liên kết quỹ cũ. `ApprovalPanel`/`RequestSummary` ghép chi tiết và biên nhận trong `approval-panel.tsx`; `RequestWorkspace` ghép thực hiện/thao tác trong `requests-client.tsx`, không tách các file nhỏ dự kiến ban đầu. Có 100 yêu cầu/quỹ, phân trang 20; mã chi phí gắn contract/quỹ/yêu cầu. Review độc lập trước đó phát hiện ba lỗi đã sửa bằng RED→GREEN. Đã bổ sung một vòng rà soát độc lập toàn Mốc 4 và các sửa chưa commit ngày 29/11: không phát hiện lỗi Important/Critical trong phạm vi đã rà soát. [Báo cáo, giới hạn và bước thử](../../milestones/04-requests-payments.md). **Chủ dự án đã nghiệm thu Mốc 4 ngày 29/11/2026. Mốc 5 đã được chủ dự án nghiệm thu.**

### Mốc 5 — Hóa đơn và hoàn ứng

**Trạng thái:** TP12 đã được chủ dự án nghiệm thu ngày 29/11/2026; chủ dự án cho phép commit sau khi thử xem/tải chứng từ trên cả trình duyệt và điện thoại. [Báo cáo Mốc 5](../../milestones/05-receipts-reimbursements.md). Private S3-compatible storage, grant đúng phiên, evidence và hoàn ứng qua hai lượt duyệt dùng ABI v4/revision mới `m5-reimbursements-v2`. Quỹ v3 tiếp tục gắn contract gốc, không tự chuyển tiền. QR và quyết toán vẫn thuộc Mốc 6–7.

### TP12: Tệp đính kèm và hoàn tiền ứng trước

**Files:** `be/src/storage/{s3-storage.service,uploads.controller}.ts`, `be/src/modules/expenses/`, `be/prisma/schema.prisma`, `be/test/{uploads,reimbursements}.e2e-spec.ts`, `contracts/tourpay/src/{requests,types}.rs`, `contracts/tourpay/src/tests/reimbursements.rs`, `fe/src/features/expenses/`.

**Interfaces:** `presignUpload(actor, tripId, file): Promise<{ uploadId, uploadUrl, token, expiresAt }>` (opaque capability qua API cùng origin, không đưa object key tùy chọn cho client); `createExpense(actor, input): Promise<ExpenseView>`; reimbursement request chứa `expenseId`, người ứng và allocations. Mỗi khoản chi có một định danh; khoản hoàn ứng chỉ thanh toán nghĩa vụ của khoản đó.

- [x] Kiểm thử upload/download trái quyền, sai phiên, giả object key và file vượt giới hạn. JPEG/PNG/PDF tối đa 10 MiB; grant 5 phút, xác minh object sau upload; COMPLETE bất biến, CAS gia hạn và thu hồi lượt bỏ dở.
- [x] S3 riêng tư (RustFS local) và metadata PostgreSQL, quyền session/thành viên. Browser QA HTTPS tải đúng bytes, không public bucket.
- [x] Minh khai 40 → hai người khác duyệt → contract hoàn đúng về Minh, chi phí ghi một lần. Nghĩa vụ đã xác nhận còn tồn tại khi hủy/từ chối/hết hạn; mở lại cùng mã/phiên bản mới, không kẹt ở giới hạn 100.
- [x] Rust35, unit212 (FE113 + BE64 + validators35, chạy lại trước commit), DB/API58, lint/typecheck/build/Wasm đạt; proof Testnet quỹ280 →240, người ứng+40, chi phí160 giữ nguyên. Một review toàn mốc và một đợt sửa/kiểm thử hồi quy đã thực hiện.
- [x] Chủ dự án xác nhận thử hóa đơn/hoàn ứng và bản sửa xem/tải trên trình duyệt/điện thoại thành công, cho phép commit Mốc5. Không tự chuyển Mốc6.
- [ ] Tích hợp chặn quyết toán khi còn outstanding vào TP15–TP16 (phụ thuộc Mốc7, chưa triển khai quyết toán ở TP12).


### Mốc 6 — Cửa hàng và QR

**Trạng thái 30/11/2026:** TP13–TP14 đã được chủ dự án nghiệm thu và cho phép chốt commit, gồm bản sửa bỏ lượt ký sau Cancel để chuyển đơn khác. Contract riêng m6-qr-v1/ABI5, quỹ 240 → 200, cửa hàng nhận đúng 40 và quỹ thứ hai không trả trùng. [Báo cáo và hướng dẫn](../../milestones/06-merchant-qr-payments.md).

### TP13: Đơn cửa hàng on-chain và chống trả trùng toàn contract

**Files:** `contracts/tourpay/src/{orders,requests,storage}.rs`, `contracts/tourpay/src/tests/orders.rs`, `be/src/modules/merchants/`, `packages/validators/src/qr.ts`, `fe/src/features/merchant/`.

**Interfaces:** `create_order(env, actor, order_id, amount, recipient)` với actor là merchant được ký; lưu immutable order, hạn chain `created_at + 15 phút`. `get_order(merchant, order_id) -> OrderView`. QR v1 chứa `{ v: 1, network, contractId, merchantAddress, orderId }`; không lấy amount/recipient từ QR làm dữ liệu có thẩm quyền.

- [x] Viết test T11/T13/T25/T27: sai tài sản/mạng/contract, đơn hết hạn, trùng merchant+order ID và sửa recipient bị chặn.
- [x] Implement registry order chung toàn contract; execute QR đối chiếu order và request, chuyển tiền + đánh dấu paid trong một transaction. Token nhận phải là SAC được cấu hình; merchant phải ký việc đăng ký.
- [x] Test hai fund ID cùng trả BKK-001: một lần thành công, một lần bị chặn; quỹ thua không mất tiền, khoản giữ của nó được giải phóng qua đường hủy/hết hạn hợp lệ.
- [x] Làm màn cửa hàng tạo/hiển thị QR, chờ xác nhận, biên nhận/lịch sử; BE index order theo sự kiện, không tự đánh dấu đã nhận.
- [x] Kết quả Rust/QR đã đạt, chủ dự án đã nghiệm thu và cho phép commit. Lệnh `cargo test -p tourpay orders`; kiểm tra QR serialize/parse round trip và commit.

### TP14: Quét QR trên app, chọn quỹ và thanh toán

**Files:** `fe/src/features/qr/{qr-scanner,qr-review,qr-payment-flow}.tsx`, `fe/src/app/pay/scan/page.tsx`, `fe/src/features/qr/qr.test.tsx`, `fe/e2e/qr-payment.spec.ts`.

**Interfaces:** `parseOrderQr(raw: string): OrderReferenceV1`; từ ref gọi API/getter TP13; tạo `RequestInput(kind=QR)` rồi dùng pipeline duyệt/execute đã có. Không thêm đường chi bỏ qua hai lượt duyệt.

- [x] Viết test QR hỏng, sai network/contract, hết hạn, đơn đã trả, người dùng không cấp camera; không tạo giao dịch sai và có đường nhập/tải ảnh khi camera không dùng được.
- [x] Implement camera/ảnh, preview cửa hàng/recipient/token/amount lấy từ chain, chọn quỹ và người chia; hiển thị hạn 15 phút xuyên suốt chờ duyệt.
- [x] Demo Testnet vận hành và thử QR của chủ dự án đã đạt. BKK-001=40 sau hoàn ứng: quỹ 240 → 200, cửa hàng tăng 40. Quét lại hiện biên nhận, không trả lần hai. Kiểm tra thật camera trên mobile HTTPS.
- [x] Kiểm thử FE/browser và bản sửa Varial đã đạt; chủ dự án cho phép commit. Lệnh `npm run test --workspace=@tourpay/fe -- qr`, `npm run test:e2e --workspace=@tourpay/fe -- qr-payment`; commit.

### Mốc 7 — Quyết toán

### TP15: Khóa quỹ chi, lập phương án và xác nhận tất cả

**Files:** `contracts/tourpay/src/{settlements,funds,types}.rs`, `contracts/tourpay/src/tests/settlements.rs`, `be/src/modules/settlements/`, `fe/src/features/settlements/settlement-client.tsx`.

**Interfaces:** `start_settlement(env, actor, fund_id) -> Settlement`, `confirm_settlement(env, actor, fund_id, settlement_id)`, `get_settlement(...) -> SettlementView`. Actor bắt đầu là trưởng nhóm; chỉ bắt đầu sau khi xử lý hết request mở và hoàn ứng. Contract tính ròng từ ledger, không nhận bảng chia tùy ý do BE tính.

- [x] Viết test T15/T29: thiếu một người xác nhận chưa hoàn; đóng góp khác nhau 160/100/80/60, phần chi 50 mỗi người → nhận 110/50/30/10.
- [x] Implement khóa chi/góp mới khi vào SETTLING, chụp ledger bất biến, tính nghĩa vụ bằng số nguyên, xác nhận từng member một lần đúng settlement ID. Không dùng ngưỡng hai người cho bước này.
- [x] Test còn request mở/hoàn ứng chưa giải quyết thì không bắt đầu; không sửa phương án mà giữ xác nhận cũ; không cho leader bỏ qua thành viên im lặng.
- [x] FE hiển thị công thức, đóng góp/phần chi/đã hoàn ứng/khoản thiếu/nhận lại, trạng thái từng người; không cộng tiền hoàn ứng thêm vào refund.
- [x] Chạy `cargo test -p tourpay settlements`, test UI preview số ròng; đã qua. Commit chờ chủ dự án nghiệm thu.

### TP16: Thu nợ, hoàn từng người và đóng quỹ

**Files:** `contracts/tourpay/src/settlements.rs`, `contracts/tourpay/src/tests/refunds.rs`, `be/src/modules/settlements/`, `fe/src/features/settlements/settlement-client.tsx`.

**Interfaces:** `pay_settlement_debt(env, actor, fund_id, settlement_id, amount)`, `claim_refund(env, actor, fund_id, settlement_id)`, `close_fund(env, actor, fund_id)`; actor claim là thành viên nhận khoản hoàn của chính mình, không tùy ý đổi recipient.

- [x] Viết test T16/T29: chưa thu đủ nợ thì không hoàn; người nợ tự ký nộp; không ghi khoản nộp thành contribution mới, không tính lại net sau khi khóa.
- [x] Implement trả đúng nghĩa vụ còn thiếu; refund tới ví đã khóa, theo dõi paid amount/status từng người, transfer lỗi không đánh dấu paid. Không có hoàn âm, không tự trích ví.
- [x] Test hoàn An thành công rồi Linh lỗi: retry Linh không trả An lại. Đóng quỹ chỉ khi nợ/refund/reserve/nghĩa vụ còn lại bằng 0 theo ledger quản lý.
- [x] Demo sau 200 chi phí, bốn người góp 100 → mỗi người refund 50, quỹ 200 → 0; chạy thêm fixture thiếu tiền với số ròng âm, không tái dùng số dư demo chính.
- [x] Chạy `cargo test -p tourpay refunds`, kiểm tra SAC transfer thực; đã qua. Commit chờ chủ dự án nghiệm thu.

- [x] Chủ dự án nghiệm thu hai [kịch bản Mốc 7](../../milestones/07-settlements.md) bằng ví trình duyệt ngày 01/12/2026, gồm hoàn đều và thu khoản thiếu trước hoàn; chốt commit sau kiểm tra kỹ thuật cuối. Safari/iPhone và PWA cho thao tác quyết toán mới tiếp tục kiểm chứng tại TP19. Mốc 8 bắt đầu ngày 01/12/2026 và được chủ dự án nghiệm thu chức năng ngày 02/12/2026.

### Mốc 8 — Hoàn thiện ứng dụng

### TP17: Lịch sử, báo cáo và đối soát bền vững

**Files:** `be/src/blockchain/{event-projector,transaction-reconciler,sync-cursor}.ts`, `be/src/modules/reports/`, `be/test/reconciliation.e2e-spec.ts`, `fe/src/features/{history,reports}/`.

**Interfaces:** `project(event: ChainEvent): Promise<void>` idempotent; `reconcileFund(fundId): Promise<ReconciliationView>`; `GET /v1/trips/:tripId/reports` trả contributions/expenses/settlement cùng mốc chain đã sync.

- [x] Viết test T14/T18: cùng event nạp ba lần vẫn một payment; restart giữa batch không bỏ event; DB stale không cho UI kết luận đủ quyền chi.
- [x] Lưu cursor và upsert projection trong transaction DB; xử lý replay và khoảng dữ liệu đã bỏ lỡ bằng đọc contract/transaction đã lưu. Không phụ thuộc khả năng truy vấn event lịch sử vô hạn của RPC.
- [x] Làm lịch sử lọc theo quỹ/thành viên/loại/trạng thái, báo cáo đóng góp/phần chi/số dư/giữ tiền; hiện thời điểm đồng bộ và đường xem explorer.
- [x] Chạy `npm run test:e2e --workspace=@tourpay/be -- reconciliation` và đối chiếu báo cáo với số dư chain; chủ dự án nghiệm thu, yêu cầu chốt commit ngày 02/12/2026.

### TP18: Phủ đầy các nhóm màn hình trong thiết kế

**Files:** `docs/ui-coverage.md`, `fe/src/features/{onboarding,profile,notifications,settings}/`, `be/src/modules/{users,notifications}/`, `fe/e2e/app-navigation.spec.ts`.

**Interfaces:** `GET/PATCH /v1/me`, `GET /v1/notifications`, `PATCH /v1/notifications/:id/read`; notification chỉ phản ánh sự kiện được kiểm chứng, không điều khiển quyền chi.

- [ ] Lập bảng màn/nhánh chỉ từ file Figma `taFuWMPNXpu50xQrlI26dg` → route/component/API/contract task/trạng thái. Mỗi màn có cách bố trí mobile/desktop trong cùng FE responsive/PWA; không nhập inventory 57 màn web cũ. Kiểm kê số màn thực tế khi đọc Figma, không coi số màn là số route bắt buộc.
- [x] Hoàn thiện onboarding, hồ sơ, thông báo trong app, cài đặt, loading/empty/error/forbidden, từ chối ký và session hết hạn; liên kết đúng các luồng đã xây.
- [x] Đánh dấu ngân hàng/MoneyGram/tỷ giá đối tác là mô phỏng ngay trong nhánh liên quan; không hiển thị chuyển fiat thật.
- [x] Kiểm tra navigation desktop/mobile, back từ QR/duyệt/quyết toán không gửi giao dịch lại; chạy `npm run test:e2e --workspace=@tourpay/fe -- app-navigation`; commit.

### TP19: Responsive, PWA và sử dụng trên thiết bị thật

**Files:** `fe/public/{manifest.json,icons/}`, `fe/src/app/layout.tsx`, `fe/src/features/pwa/install-help.tsx`, `fe/e2e/pwa.spec.ts`, `docs/runbooks/mobile-checklist.md`.

**Interfaces:** manifest/start URL/scope đúng origin FE, icons 192/512; PWA gọi cùng NestJS API. Service worker nếu có chỉ cache tài nguyên tĩnh được phép, không cache phiên/hóa đơn/API tiền hoặc queue giao dịch offline.

- [x] Kiểm tra layout 360/390/768/1440 px; không tràn ngang, số tiền và nút ký nhìn rõ. Thống nhất #1033FF và Be Vietnam Pro theo thiết kế.
- [x] Cấu hình HTTPS, manifest/icons và hướng dẫn cài theo nền tảng; kiểm tra thật một Android và một iPhone nếu phạm vi demo có cả hai. Ghi rõ thiết bị thực sự đã thử.
- [x] Test offline không gửi giao dịch và không báo số dư cache là dữ liệu mới; camera bị từ chối có cách tiếp tục; quay lại từ ví mobile không mất intent/hash.
- [x] Chạy `npm run build --workspace=@tourpay/fe`, `npm run test:e2e --workspace=@tourpay/fe -- pwa`; kiểm tra lại connect/sign QR trong PWA đã cài, rồi commit.

Biên bản triển khai và nghiệm thu chức năng ngày 02/12/2026: [Mốc 8](../../milestones/08-history-ui-pwa.md). Figma MCP giới hạn Starter, không đánh dấu hoàn tất inventory toàn file. HTTPS/manifest đã kiểm tra kỹ thuật; người dùng xác nhận iPhone cài PWA, thanh toán QR, Cancel/mất mạng/quay lại Varial hoạt động đúng. Không suy ra Android đã được kiểm thử. Giữ điểm nhỏ về hiển thị hoàn thành hướng dẫn và giới hạn inventory Figma. Mốc 9 được chủ dự án yêu cầu bắt đầu sau nghiệm thu M8.

### Mốc 9 — Nghiệm thu và bàn giao demo

Chủ dự án đã kiểm thử và nghiệm thu thành công ngày 02/12/2026 trên máy hiện tại + HTTPS tạm. Chủ dự án đã yêu cầu chốt commit. Xem [biên bản](../../milestones/09-demo-handoff.md), [ma trận T01–T30](../../test-matrix.md) và [demo script](../../demo-script.md). Chủ dự án đã yêu cầu commit sau nghiệm thu; không tự push/merge hoặc chuyển Mốc 10.

### TP20: T01–T30, fixture demo và kiểm tra toàn luồng

**Files:** `docs/test-matrix.md`, `docs/demo-script.md`, `be/test/end-to-end-demo.e2e-spec.ts`, `fe/e2e/demo-flow.spec.ts`, `infrastructure/stellar/demo-fixtures.ts`.

**Interfaces:** test matrix ánh xạ từng Txx tới file/test/kết quả/log; fixture tạo metadata và cấu hình ví công khai, không đóng gói private keys vào test FE/BE production.

- [x] Chạy và ghi bằng chứng T01–T30; tách unit contract, integration BE/DB/RPC và UI E2E. Test cần chữ ký ví thật có checklist thủ công, không đánh dấu đạt bằng mock.
- [x] Chạy tuyến chính độc lập: góp 400 → khách sạn 120 còn 280 → hoàn Minh 40 còn 240 → QR 40 còn 200 → hoàn 50/người còn 0; tổng chi 200, mỗi người chịu 50.
- [x] Chạy tuyến riêng: góp khác nhau, có người còn nợ, chia cent, reject/cancel/expiry, hai quỹ cùng QR, mất kết nối, transfer lỗi và restore dữ liệu. Không cộng số liệu tuyến riêng vào tuyến chính.
- [x] Chạy `npm run lint`, `npm run typecheck`, `npm run test`, `cargo test -p tourpay`, `stellar contract build`, `npm run build` và các bộ E2E; sửa lỗi liên quan rồi chạy lại đúng phạm vi bị ảnh hưởng.
- [x] Rà soát code tiền/auth, quyền quản trị, số dư giữa quỹ và chống replay; mọi lỗi sai tiền/đánh dấu trả nhầm phải được sửa trước demo, không thay bằng thông báo UI. Commit kết quả và ma trận kiểm thử.

### TP21: Deploy demo, TTL/restore và tài liệu bàn giao

**Files:** `infrastructure/docker/`, `docker-compose.yml`, `infrastructure/stellar/deploy-tourpay.ts`, `be/src/blockchain/storage-maintenance.ts`, `docs/runbooks/{deployment,ttl-restore,recovery}.md`, `README.md`.

**Interfaces:** artifact deploy lưu network/SAC ID/contract ID/Wasm hash/thời điểm; health/readiness FE/BE/database; tác vụ `inspectStorage`, `extendStorage`, `restoreStorage` chỉ duy trì dữ liệu, không quyết định phê duyệt.

- [x] Chọn môi trường host FE, BE, PostgreSQL và S3; deploy HTTPS, cấu hình API origin/session/CORS/biến testnet và migration theo version đã khóa. Không bật mainnet ngoài phạm vi.
- [x] Bổ sung duy trì instance/code/persistent entries liên quan tiền và dấu order đã trả; viết test T30 phục hồi rồi thử trả lại vẫn bị chặn. Không dùng TTL làm expiry nghiệp vụ.
- [x] Kiểm tra dữ liệu DB cần lưu bền vững khi container restart, sao lưu/khôi phục và đối soát chain; cấu hình secret theo môi trường, loại khỏi bundle FE và log.
- [x] README có bước cài/chạy, scripts, public IDs, ví được hỗ trợ, trình tự demo, cách reset testnet và lỗi thường gặp. Chạy lại tuyến demo TP20 trên môi trường đã deploy, không chỉ local.
- [x] Ghi danh sách hạn chế còn thực tế và bằng chứng explorer; commit tài liệu bàn giao. Bàn giao khi tất cả điều kiện mục 5 đạt.


Triển khai/tự kiểm tra và nghiệm thu người dùng đã hoàn tất ngày 02/12/2026; chủ dự án đã yêu cầu chốt commit và nhận hướng dẫn địa chỉ cố định. Rà soát độc lập và danh sách hạn chế đã ghi tại biên bản M9. T30 có host restore + extend mạng thật, chưa có archive/restore mạng thật; không đánh đồng các lớp bằng chứng.

### Mốc 10 — Tối ưu khi cần

### TP22: Redis/BullMQ, worker riêng, CI/CD và giám sát nâng cao

**Files:** `be/src/queue/`, `be/src/workers/`, `infrastructure/docker/worker.Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`, `docs/runbooks/background-jobs.md`.

**Interfaces:** job payload chứa intent/event ID, không chứa secret; job ID ổn định theo sự kiện. Worker gọi lại projector/reconciler TP17, không viết một luồng chi tiền thứ hai.

- [ ] Chỉ bắt đầu khi có lý do cụ thể: nhiều tác vụ, retry bền vững, tách tải hoặc tự động hóa. Chưa cần thì giữ task này chưa thực hiện, không chặn demo.
- [ ] Viết test gửi trùng job/restart/retry không nhân đôi notification/projection; lỗi tạm thời retry có giới hạn, lỗi nghiệp vụ không tự gửi giao dịch tiền mới.
- [ ] Thêm Redis/BullMQ và worker theo nhu cầu; CI chạy lint/typecheck/build/unit/contract tests, cấu hình môi trường testnet có kiểm soát cho test tích hợp; không auto deploy ngoài môi trường đã định.
- [ ] Chạy smoke tắt/bật worker và replay job; thêm cảnh báo sync trễ/TTL thấp/giao dịch UNKNOWN; ghi runbook rồi commit.

## 4. Ánh xạ bộ kiểm thử đã chốt

| Mã yêu cầu | Task thực hiện / kiểm chứng |
| --- | --- |
| T01, T02 | TP02, TP08 |
| T03 | TP08, TP09, TP10 |
| T04, T05, T06, T07 | TP10, TP11 |
| T08, T09 | TP09 |
| T10 | TP11 |
| T11, T12, T13 | TP13, TP14; T13 còn có TP11 |
| T14 | TP06, TP17 |
| T15 | TP12, TP15, TP16 |
| T16 | TP16 |
| T17 | TP08, TP10, TP11 |
| T18 | TP06, TP17 |
| T19, T20 | TP08 |
| T21 | TP10 |
| T22 | TP09, TP10 |
| T23, T24 | TP10 |
| T25 | TP10, TP13 |
| T26 | TP11 |
| T27 | TP13 |
| T28 | TP02, TP09 |
| T29 | TP15, TP16 |
| T30 | TP21 |

TP20 là lần chạy tổng hợp và ghi bằng chứng; không thay kiểm thử ngay trong task sở hữu logic.

## 5. Điều kiện bàn giao demo

- [ ] Máy mới làm theo README có thể chạy FE/BE/PostgreSQL và build contract theo phiên bản đã khóa.
- [ ] FE desktop/mobile dùng cùng NestJS API; PWA cài và ký được trên thiết bị đã xác nhận hỗ trợ.
- [ ] Bốn người ký tham gia; đóng góp 400 token được đối chiếu bằng số dư và hash.
- [ ] Hai người khác người tạo duyệt; không tự duyệt/lặp/sai version; thiếu tiền/hết hạn không chi; khoản giữ được giải phóng đúng.
- [ ] QR cửa hàng nhận 40 thật và chỉ một lần trên toàn contract, kể cả thử từ quỹ khác.
- [ ] Hoàn ứng 40 không cộng thêm 40 chi phí; quyết toán cần đủ người xác nhận, thu nợ trước, hoàn đúng và không hoàn trùng.
- [ ] T01–T30 có kết quả và bằng chứng; frontend mock hoặc trạng thái DB tự sửa không được tính là đạt phần blockchain.
- [ ] Các màn/nhánh của duy nhất Figma `taFuWMPNXpu50xQrlI26dg` có ánh xạ trong `docs/ui-coverage.md`, có bố cục desktop/mobile/PWA và trạng thái loading/empty/error, quyền truy cập phù hợp; không dùng bản web cũ.
- [ ] Có đối soát/retry an toàn, TTL/restore, public config và runbook khôi phục; không có secret trong Git/FE/log.
- [ ] Ngân hàng/MoneyGram vẫn được ghi là mô phỏng; chưa tuyên bố hỗ trợ tiền thật hoặc mainnet.

## 6. Cách theo dõi tiến độ và phạm vi ưu tiên

Mỗi task đi theo trạng thái `Chưa làm → Đang làm → Chờ kiểm chứng → Hoàn tất kỹ thuật`; chỉ đánh dấu checkbox sau khi lệnh/kiểm tra thực tế đạt. Một mốc chỉ chuyển từ `Hoàn tất kỹ thuật → Chờ người dùng nghiệm thu → Đã nghiệm thu` theo phản hồi thực tế của chủ dự án. Đánh dấu xong các task không tự cho phép chuyển mốc. Mỗi task là một commit có thể review; không gom việc đổi schema, thay ABI và UI không liên quan vào cùng commit lớn.

**Ba điểm có thể demo sớm:** sau TP08 có góp quỹ thật; sau TP11 có chi qua hai lượt duyệt; sau TP14 có cửa hàng nhận tiền QR. Sau TP16 có trọn chu trình tiền; TP17–TP21 hoàn thiện tính dùng được, giao diện, vận hành và bàn giao.

**Nếu cần rút ngắn:** làm tuyến tiền chính và UI bắt buộc trước; hoãn queue/worker riêng, thông báo push, chart nâng cao và CI/CD deploy tự động. Không bỏ chữ ký, kiểm tra quyền, chống trả trùng, giữ số dư, đối soát hoặc kiểm thử quyết toán để đổi lấy tốc độ.

**Chưa đưa ngày kết thúc cố định:** cần đo thực tế TP01–TP06, đặc biệt môi trường Rust/CLI và đường ký mobile, rồi mới ước lượng từng mốc. Kế hoạch này xác định thứ tự và điều kiện hoàn thành, không coi số lượng màn Figma là thời gian coding.

## 7. Tự rà soát kế hoạch trước khi thực hiện

- Phạm vi: tám nhóm yêu cầu và mười quyết định đã được nối tới task; stack FE/BE theo v1.2, nguồn Figma duy nhất theo v1.3; T01–T30 có bảng ánh xạ.
- Dữ liệu: amount/ID trên JSON là chuỗi; `netAtomic` được phép âm có chủ ý; tên DTO/action/interface dùng thống nhất giữa các task.
- Auth: phiên backend không thay chữ ký on-chain; ví đổi/mạng đổi làm mất ngữ cảnh ký cũ; test thiếu auth độc lập với mock.
- Đồng thời: reserve kiểm tra trên contract; cùng đơn được chống trùng ở registry chung; projector/job có idempotency.
- Quyết toán: phase SETTLING khóa phát sinh chi/góp, snapshot bất biến, tất cả xác nhận, ledger thu nợ riêng và trạng thái hoàn riêng.
- Phạm vi hiện tại: TP01–TP11 đã triển khai, tự kiểm chứng và được chủ dự án nghiệm thu qua Mốc 1–4. TP12 đã triển khai, tự kiểm chứng và được chủ dự án nghiệm thu ngày 29/11/2026. TP13–TP14 đã nghiệm thu ngày 30/11/2026; TP15–TP16 đã nghiệm thu ngày 01/12/2026; TP17–TP19 đã được chủ dự án nghiệm thu chức năng ngày 02/12/2026, với giới hạn Figma/điểm nhỏ ghi trong biên bản M8. TP20–TP21 đã triển khai, tự kiểm chứng và được chủ dự án nghiệm thu ngày 02/12/2026. TP22 chưa thực hiện.

## 8. Nguồn triển khai để tra cứu theo phiên bản đã khóa

- [Stellar: viết, kiểm thử và deploy contract Rust](https://developers.stellar.org/docs/build/smart-contracts/getting-started/hello-world).
- [Stellar: authorization và require_auth](https://developers.stellar.org/docs/learn/fundamentals/contract-development/authorization).
- [Stellar Asset Contract](https://developers.stellar.org/docs/tokens/stellar-asset-contract).
- [Stellar persistent storage](https://developers.stellar.org/docs/build/guides/storage/use-persistent).
- [SDK ví Freighter/Varial do Stellar duy trì](https://github.com/stellar/freighter-developer-docs). Khi chọn ví, kiểm tra tên package và tính năng ký desktop/mobile đang hỗ trợ; các tên WalletAdapter trong kế hoạch là interface nội bộ TourPay.
- [Next.js PWA](https://nextjs.org/docs/app/guides/progressive-web-apps).
- [NestJS](https://docs.nestjs.com/), [Prisma/PostgreSQL](https://www.prisma.io/docs/prisma-orm/quickstart/postgresql), [TanStack Query](https://tanstack.com/query/latest), [NestJS BullMQ](https://docs.nestjs.com/techniques/queues).

Các lệnh npm trong kế hoạch là script cần tạo ở TP01/TP03; chưa khẳng định repository hiện tại đã chạy được chúng. Cú pháp SDK/CLI phải khớp lockfile và phiên bản công cụ được chọn, không chép lệnh từ major khác.

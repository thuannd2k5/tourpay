# TourPay Multicurrency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task after the user explicitly starts. Steps use checkbox (`- [ ]`) syntax for tracking. Do not implement while preparing this plan.

**Goal:** Nhập, duyệt và báo cáo khoản chi VND/THB với snapshot tỷ giá, tiếp tục chuyển và quyết toán đúng USDC Testnet.

**Architecture:** Tính tiền bằng integer tại shared validators; BE tạo policy/quote/binding bất biến. Giữ các phương thức ABI6 và QR v1; ABI7 bổ sung hash FX cho Order theo [phụ lục đã chọn](2026-12-07-order-fx-contract.md). Không dùng transaction memo với Soroban.

**Tech Stack:** Next.js/PWA, NestJS, Prisma/PostgreSQL, TypeScript/BigInt, Stellar SDK theo lockfile, Vitest/Playwright hiện có.

**Spec:** [Thiết kế chung](../specs/2026-12-07-fiat-simulation-multicurrency-design.md).

## Global Constraints

- Chủ dự án đã ra lệnh bắt đầu ngày 07/12/2026. UI0 được thực hiện trong nhánh codex/fx-ramps-ui0; chủ dự án đã duyệt UI0 và phần nền tảng Task A1–A4 đã qua kiểm tra tự động ngày 08/12/2026; gate A1 chờ chủ dự án nghiệm thu trước commit/A2. Chỉ migrate schema kiểm thử riêng; chưa deploy hoặc ký giao dịch lên chain.
- USDC nghiệp vụ bước 0,01 = 100000 atomic; không sửa `parseMoney`, `splitEven` hoặc ABI để đổi độ chính xác.
- VND 0 số lẻ; THB 2 số lẻ. Rate `DEMO-FX-1`: VND 25000/1, THB 35/1 trên 1 USDC. Phí mô phỏng 0; quote TTL 300 giây.
- Release đầu bật VND/THB, cấu hình danh mục chung để mở rộng sau; không ship EUR/JPY/SGD hoặc tỷ giá của chúng ở giai đoạn này. Tiền hiển thị trong Hồ sơ phân biệt balance ví, fiat mô phỏng và tiền thuộc quỹ.
- Memo request có FX: mô tả tối đa 209 byte UTF-8 + newline + marker 70 byte `[FX1:<sha256>]`; memo thuần vẫn 280 byte.
- Không đổi dữ liệu/quỹ cũ, tạo metadata tỷ giá giả cho lịch sử cũ, hoặc coi DEMOUSD là USDC.
- SessionGuard + ExpectedWalletGuard cho API user; same-origin cho mutation; không tin amount/rate/digest do FE tự khai.
- Chạy kiểm tra tuần tự, `NODE_OPTIONS=--max-old-space-size=512`, Vitest `--maxWorkers=1`. Commit sau nghiệm thu gate, không auto push/merge.
- Trước sửa FE đọc `fe/AGENTS.md` và tài liệu Next cài đặt. Giao diện lavender B, 320/390/768/1440 px, Safari/PWA và extension.

## Review Focus

- Input tiền Việt có dấu phân cách/khoảng trắng/số âm/exponent/Unicode digit: từ chối hoặc chuẩn hóa theo một parser duy nhất, không hiểu sai giá trị — Task A1.
- Một khoản rất nhỏ không biểu diễn đúng cent: áp dụng đúng hướng làm tròn và hiển thị trước ký — Task A1/A5.
- Tỷ giá hết hạn hoặc đổi khi ví đang ký; retry/back/reload: không thay snapshot đã xem lại, không tạo hai binding/intent — Task A2/A4.
- FX metadata bị mất, sửa, lệch phiên bản hoặc khác owner/order/fund: không hiển thị là đã xác minh hoặc duyệt nhầm — Task A3/A4/A6.
- Khoản chi bị từ chối/sửa hoặc hoàn ứng chưa được trả: báo cáo không cộng hai lần và không áp rate mới cho lịch sử — Task A7.

---

## Thứ tự và checkpoint

A1–A4 tạo gate **A1 — nền tảng tỷ giá/binding**. A5–A8 tạo gate **A2 — giao diện và toàn luồng đa tiền tệ**. Chủ dự án kiểm thử gate A1 và A2; chỉ sau xác nhận mới chốt commit. Phần B nạp/rút dùng các interface của A1–A4, bắt đầu sau khi phần A được chấp thuận.

### Task A0: Chốt mẫu giao diện trước code chức năng

**Files khi bắt đầu:** `docs/design/fx-ramps-review.md`, bộ ảnh/preview `docs/design/fx-ramps/` cho 390px và 1440px; không thêm component nghiệp vụ ở bước này.

- [x] Mẫu bộ nhập USDC/VND/THB, review 105 THB→3 USDC và bản có làm tròn; hiển thị giả định/quote còn hạn trước ký.
- [x] Mẫu ví tách USDC/XLM với tài khoản VND/THB mô phỏng; form nạp/rút BANK/MONEYGRAM, phiếu DEMO-MG và timeline trạng thái.
- [x] Mẫu Hồ sơ mới mobile/desktop: thông tin cá nhân/ví ở trên, số dư USDC và XLM rõ đơn vị, phần tài khoản mô phỏng riêng có booked/held/available; link thao tác nhanh và trạng thái cập nhật. Mẫu giai đoạn A chỉ có balance on-chain; phần fiat được kích hoạt khi B hoàn thành API, không dùng số dư giả cứng trong app thật.
- [x] Mẫu trạng thái worker tắt, thiếu dự trữ, đang chờ chữ ký, UNKNOWN, cancel-requested và metadata FX không xác minh được; không có nút cho phép trả lặp.
- [x] Giữ lavender B và responsive; kiểm tra không tràn ở 320px. Trình chủ dự án xem và chốt UI0 trước khi bắt đầu A1–A8. Preview chỉ là mẫu, không tạo giao dịch hoặc số dư ví thật.

**UI0 ngày 07/12/2026:** mẫu và kiểm tra hiển thị đã có tại [bản duyệt](../../design/fx-ramps-review.md); chủ dự án đã duyệt. MoneyGram được minh họa bằng phiếu riêng; chọn phương thức trong form chưa nối luồng. A1–A4 đang thực hiện.

### Task A1: Types, parser và quy tắc làm tròn

**Files:** Create `packages/shared-types/src/currencies.ts`, `packages/shared-types/src/fx.ts`, `packages/validators/src/fx.ts`, `packages/validators/src/fx.test.ts`; Modify hai `src/index.ts` tương ứng.

**Interfaces:** `FiatCurrency='VND'|'THB'`; `FxPolicy={id:string;revision:string;rates:Record<FiatCurrency,{numerator:string;denominator:string}>}`; `MoneyConversion={currency:FiatCurrency;localMinor:string;usdcAtomic:string;rounding:'UP_USDC_CENT'|'DOWN_USDC_CENT'|'DOWN_LOCAL_MINOR'}`. Export `parseLocalMoney(text,currency):string`, `quoteSpend(currency,localMinor,policy):MoneyConversion`, `quoteDeposit(...)`, `quoteWithdrawal(currency,usdcAtomic,policy):MoneyConversion`.

Registry `SUPPORTED_FIAT_CURRENCIES` trong currencies.ts có VND/THB metadata; FiatCurrency suy ra từ registry thay vì lặp union rải rác. `GET /v1/fx/policy` trả `supportedCurrencies`. Parser, format và UI chọn tiền dùng chung registry; thêm tiền sau có checklist metadata + policy mới + migration enum nếu có + regression tests. Mã chưa hỗ trợ bị từ chối, không fallback mặc định thành VND.

- [x] RED: tạo test assertions `quoteSpend('THB','10500',policy).usdcAtomic === '30000000'`, `'100' → '300000'`; `quoteDeposit('VND','251',policy).usdcAtomic === '100000'`; `quoteWithdrawal('VND','40000000',policy).localMinor === '100000'`.
- [x] Run `npm run test --workspace=@tourpay/validators -- fx --maxWorkers=1`; phải FAIL trước implementation.
- [x] Implement pure BigInt functions theo công thức spec; validate canonical/min/max/rate dương; zero output bị từ chối. Test USDC/THB 3 số lẻ, VND có số lẻ, `1e3`, âm, `NaN`, chuỗi quá dài, dấu phân cách và tổng chia 0,03 cho ba người không mất cent.
- [x] GREEN: command trên và `npm run build:packages` đạt; các money/allocation tests cũ giữ nguyên.

### Task A2: Migration FX và quote API

**Files:** Modify `be/prisma/schema.prisma`, `be/src/app.module.ts`; Create migration `be/prisma/migrations/<generated>_fx_quotes/migration.sql`, `be/src/modules/fx/{fx.module,fx.controller,fx-quotes.service}.ts`, `be/test/fx-quotes.e2e-spec.ts`.

**Interfaces:** `FxQuoteInput` là union SPEND/DEPOSIT nhận currency+localMinor hoặc WITHDRAW nhận currency+usdcAtomic; không nhận rate tự do. `FxQuoteView` gồm id, purpose, currency, localMinor, usdcAtomic, policy snapshot, rounding, expiresAt. `FxQuotesService.create(actor:TripActor,input):Promise<FxQuoteView>`; `getOwned(actor,id)`; `consumeForBinding(actor,id,bindingKey)` atomic/idempotent. Trong phần A chỉ bật SPEND; DEPOSIT/WITHDRAW trả feature unavailable cho tới phần B.

- [x] RED assertions: cùng request key cùng payload trả cùng quote, đổi amount/owner bị từ chối; dùng quote sau 301 giây bị chặn. Policy revision mới không làm quote cũ đổi rate.
- [x] Run `npm run test:e2e --workspace=@tourpay/be -- fx-quotes --maxWorkers=1`, schema riêng; phải FAIL trước implementation.
- [x] Implement additive policy/quote models, unique owner+clientRequestId và policy immutable; seed DEMO-FX-1 idempotent không reset DB. Endpoints `GET /v1/fx/policy`, `POST /v1/fx/quotes`; BE clock quyết định expiry.
- [x] GREEN: test quote, guard cookie/origin/expected wallet, không leak quote user khác; không nhận purpose/currency ngoài allowlist.

### Task A3: Snapshot binding và xác minh metadata

**Files:** Add model FxBinding + migration; Create `be/src/modules/fx/{fx-binding.service,fx-binding,fx-binding.test}.ts`, `be/test/fx-bindings.e2e-spec.ts`; Modify `fx.controller.ts`, `packages/shared-types/src/fx.ts`.

**Interfaces:** `FxScope` union ORDER(network/contractId/merchantAddress/orderId/version=1) và REQUEST(tripId/network/contractId/fundId/requestId/requestVersion). `FxSnapshot={quoteId,purpose,currency,localMinor,usdcAtomic,policy:FxPolicy,rounding}`; `FxBindingView={id,digest,scope,snapshot:FxSnapshot,boundAction:ChainAction,contractFxHash?:string,expiresAt:string}`. `bind(actor,quoteId,scope,action):Promise<FxBindingView>` tạo DRAFT; `verifyRequestMetadata(chainRequest):Promise<FxMetadataResult>`, result union `{status:'VERIFIED',snapshot,digest}` hoặc `{status:'MISSING'|'MISMATCH'|'NONE'}`. Metadata canonical bao gồm toàn bộ input đã xem lại, rate snapshot, scope, recipient và allocations. Request version là 1 cho create hoặc expectedVersion+1 cho revise.

- [x] RED assertions: thay allocation, recipient, rate, amount, mô tả, fund hoặc version làm verify fail; mô tả tiếng Việt vượt 209 byte bị chặn, mô tả 209 byte + marker vẫn <=280.
- [x] Run tests fx-binding và fx-bindings E2E, xác nhận RED.
- [x] Implement canonical serialization/digest, reserved marker, one-use quote binding và immutable snapshots; POST `/v1/fx/bindings` trả nội dung chính thức cho FE xem lại trước ký. Không sửa proofHash hóa đơn. Request không FX giữ memo cũ.
- [x] GREEN: bản ghi thiếu/mismatch không được nâng thành VERIFIED; hủy/expire request không phụ thuộc việc tải được metadata; metadata sai scope không được đọc xuyên chuyến đi.

### Task A4: Tích hợp với prepare/submit và read models

**Điều chỉnh đã được chủ dự án chọn:** phần ORDER dùng contract hash ABI7 theo phụ lục, không dùng Memo.hash. FX hoàn ứng và suy ra snapshot QR chỉ bật sau Task A6 có kiểm thử reopen và danh tính liên kết.

**Files:** Modify `packages/shared-types/src/transactions.ts`, `be/prisma/schema.prisma`, `be/src/blockchain/{transaction-intents.service,stellar-gateway}.ts`, `be/src/modules/transactions/transactions.module.ts`, `be/src/modules/requests/requests.service.ts`, `be/src/modules/merchants/orders.service.ts`; Test existing `stellar-gateway.test.ts`, `be/test/{transactions,requests,orders}.e2e-spec.ts`.

**Interfaces:** `PrepareIntentInput.fxBindingId?:string`; `TransactionIntent.fxBindingId` nullable. `GatewayPort.prepare(actor,action,context?:{fxBinding:VerifiedFxBinding})`. Internal `authorizeBinding(actor,action,id):Promise<VerifiedFxBinding>` performs server verification; callers cannot supply a verified object from HTTP. Payload hash includes binding ID. For ABI7 order, builder passes contractFxHash to create_order_fx before simulation; for request boundAction already includes marker.

- [x] RED assertions: quote accepted before expiry remains pinned while current policy changes; stale/late wallet signature never changes amount or binding; same idempotency key with other binding fails. CREATE_ORDER has the exact expected contract hash argument and no transaction memo, and user cannot tamper with it in signed XDR.
- [x] Run targeted BE unit/E2E RED; preserve prior `record→enforce` regression.
- [x] Implement binding checks at prepare and submit, persist owner/context/link, verify chain snapshots for request reads. First prepare phải accept DRAFT trước expiresAt và gắn đúng clientRequestId atomically; cùng attempt submit sau quote expiry không bị đổi snapshot, draft hết hạn không được prepare mới. Recheck marker-bearing APPROVE_REQUEST/EXECUTE_REQUEST at submit even though those actions do not carry a new binding ID. Allow explicit revise FX→USDC-only at target version expectedVersion+1, reset approvals via existing rules, retain prior snapshot. The contract-stored FX hash and successful creation tx hash must match before Order FX becomes VERIFIED. Read services expose optional `fx` metadata; absence on old data returns NONE, not a fabricated rate.
- [x] GREEN: verify one operation/source/network/content as before; additive ABI7 keeps old methods/layouts and QR v1 compatible; expired signed attempts retained for reconciliation. **Gate A1:** demo backend quote → review → prepare, compare digest and planned XDR only; no unrelated payment automatically signed.

**Bàn giao gate A1 (08/12/2026):** [kết quả, phạm vi và các điểm còn theo dõi](../../milestones/10-multicurrency-foundation.md). 345 unit tests, 113 BE E2E, 53 contract tests đạt; typecheck/lint/fmt/WASM build đạt. Chưa commit, deploy hoặc kích hoạt contract ABI7.

### Task A5: Bộ nhập đa tiền tệ, bản xem lại và Hồ sơ mới

**Files:** Create `fe/src/features/fx/{currency-amount-field,fx-review,fx-review.test}.tsx`, `fe/src/services/fx-api.ts`, `fe/src/features/profile/{profile-wallet-summary,profile-wallet-summary.test}.tsx`; Modify `fe/src/features/requests/{request-form,requests-client,approval-panel}.tsx`, `fe/src/features/profile/profile-client.tsx`, `fe/src/services/transaction-flow.ts` và test tương ứng.

**Interfaces:** shared field nhận currency + decimal text, xuất parsed minor; `FxReview` nhận server `FxBindingView`, không tự tạo rate. TransactionFlow lưu `fxBindingId` cùng action/capability và gửi lại cùng ID khi retry; không thêm binding field vào ChainAction.input.

- [x] RED UI assertions: 105 THB review có 3,00 USDC và 35 THB/người; 1 THB có 0,03 USDC + nhãn làm tròn; sửa amount xóa quote/review cũ; đổi ví hủy context.
- [x] RED Hồ sơ: hiện tên/address/copy/network và USDC/XLM đúng ví; balance 3.1234567 giữ đủ số lẻ, số 0 cuối không làm thẻ quá dài; lỗi API không hiện 0; đổi ví không giữ số dư ví cũ; lưu tên/cài đặt/thông báo hiện có vẫn đúng.
- [x] Run targeted FE Vitest `--maxWorkers=1`, xác nhận RED.
- [x] Implement USDC mặc định không FX; VND/THB cần quote BE và bước xem lại; show policy demo + expiry trước chấp nhận, source/quote snapshot sau chấp nhận. Giữ chữ ký/handoff/Cancel/recovery hiện có.
- [x] Implement Hồ sơ mới theo UI0, dùng lại auth/profile/balance service và formatter balance riêng, không thêm API tổng tài sản hoặc cộng tiền đang ở quỹ. Giữ settings view tương thích vì profile-client hiện dùng chung component; chưa bật thẻ fiat/nút ramp trước feature B.
- [x] GREEN: không gọi ký khi quote loading/error/offline; refresh không đổi tiền trong stored action; bản đã ký không bị thay bằng tỷ giá mới.

### Task A6: Cửa hàng QR và hoàn ứng đa tiền tệ

**Files:** Modify `fe/src/features/merchant/merchant-client.tsx`, `fe/src/features/qr/{order-summary,qr-payment-flow}.tsx`, `fe/src/features/expenses/{advance-form,expenses-client}.tsx`, `be/src/modules/{merchants/orders,expenses/expenses}.service.ts`; Create `fe/e2e/fx-payments.spec.ts`, extend `be/test/{orders,reimbursements}.e2e-spec.ts`.

**Interfaces:** `FxBindingService.bindOrderRequest(actor,scope,orderRef,input)` derives a new user-owned request binding from a verified merchant Order snapshot; does not require consuming the merchant's owner-bound quote again or using current rates. Existing QR payload remains unchanged. Advance create binds its existing request and retains receipt SHA-256 separately.

- [x] RED assertions: order 105 THB fixes amount 3 USDC; customer cannot replace recipient/rate/amount; requester may read verified order snapshot without owning merchant quote; expired unbound quote blocked but live Order retains its frozen FX after quote expiry.
- [x] Run targeted E2E/UI RED.
- [x] Implement derived snapshot endpoint variant `POST /v1/fx/bindings` with `source.orderRef` instead of quoteId; verify merchant creation proof. Request versions/read models carry correct FX; advance file view/download remains intact.
- [x] GREEN: QR old USDC-only and DEMOUSD remain readable, missing metadata clearly marked; manual fixture checks real QR image/camera on phone, review and Cancel. No claim of THB actually reaching merchant.

### Task A7: Báo cáo và lịch sử theo snapshot

**Files:** Modify `packages/shared-types/src/reports.ts`, `be/src/modules/reports/{reports.service,history}.ts`, `fe/src/features/reports/reports-client.tsx`, `fe/src/features/history/history-list.tsx`; Create `be/test/fx-reports.e2e-spec.ts`, `fe/src/features/reports/fx-report.test.tsx`.

**Interfaces:** Optional metadata on history/payment rows, `originalTotalsByCurrency`, and explicit `estimatedFiatTotals` with rate-source label. Existing USDC totals/member net/reconciliation stay authoritative. Metadata joins by network/contract/fund/request/version/verified tx, never memo substring alone.

- [x] RED assertions: changing current policy does not change paid historical amounts; mixed VND/THB are separate buckets; replay same event does not add cost twice; pending/rejected/revised/paid-reimbursement semantics match existing reports.
- [x] Run fx-reports tests RED.
- [x] Implement verified snapshot enrichment; group original currencies independently; no totals that add USDC+VND+THB numerically. Legacy rows display original USDC/DEMOUSD only and a missing-FX explanation when requested.
- [x] GREEN: settlement still returns 4 USDC/person for 15−3; changing display currency cannot modify on-chain settlement plan or allocations.

### Task A8: Gate A2, vận hành và tài liệu

**Files:** Create `docs/milestones/fx-multicurrency.md`, `docs/runbooks/multicurrency.md`; Modify README and relevant test matrix. Extend backup fixtures for policies/quotes/bindings in `infrastructure/backup/` tests without weakening recovery checks.

- [x] Run sequentially build packages → all unit workspaces with `--maxWorkers=1` → relevant PG/API suites → typecheck → lint → production build → Playwright. Use existing separate test schemas, never reset public DB.
- [x] Verify backup/restore retains historical bindings and reports missing proof instead of rebuilding metadata from current policy. Inspect staged diff for secrets and accidental generated files.
- [x] Build Docker **BE then FE**, recreate only app containers after user authorizes deployment at execution time; check HTTPS/manifest/readiness and old funds/receipts.
- [x] Manual acceptance on desktop + iPhone/PWA: USDC old flow, 105 THB → 3 USDC, VND direct expense, uneven split, advance receipt, revise after one approval, QR old/new, cancel/timeout/offline, reports under changed rate policy. User self-signs all personal-wallet actions.
- [x] Report evidence and remaining limits; wait for user acceptance before commit and before starting plan B. Do not push/merge automatically.

## Self-review checklist before execution

- [ ] Exact model fields/indexes/check constraints reviewed against spec; request/order binding and target version agree between tasks.
- [ ] Plan B imports the same MoneyConversion/FxQuote types; no second FX arithmetic implementation.
- [ ] Chain facts remain readable when metadata absent; invalid FX blocks only unsafe actions, not cancel/expiry/recovery.
- [ ] No implementation starts on the strength of this document alone; explicit user start is still required.

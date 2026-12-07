# TourPay Simulated Fiat Ramps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task only after explicit user start. Steps use checkbox (`- [ ]`) syntax for tracking. This is a plan, not authorization to send transactions.

**Goal:** Nạp/rút VND/THB giả lập bằng một ví dự trữ USDC Testnet có kiểm soát, không dùng tiền thật hoặc khóa người dùng ở backend.

**Architecture:** Sổ fiat và operation idempotent ở PostgreSQL; classic USDC payment trên Stellar xác nhận token; journal durable độc lập để phục hồi. Người dùng tự ký rút bằng ví hiện có, một worker CLI cục bộ ký nạp bằng alias của reserve; BE/container không giữ khóa dự trữ.

**Tech Stack:** NestJS/Prisma/PostgreSQL, Next.js/PWA, Stellar SDK/CLI hiện có, filesystem journal trên host, Vitest/PG E2E/Playwright.

**Spec:** [Thiết kế chung](../specs/2026-12-07-fiat-simulation-multicurrency-design.md). **Dependency:** [phần A](2026-12-07-multicurrency.md), ít nhất A1–A4 đã nghiệm thu và interface ổn định; mặc định thực hiện sau toàn phần A.

## Global Constraints

- Chủ dự án đã yêu cầu commit tài liệu và chờ lệnh bắt đầu. Chưa triển khai code, tạo ví, xin token, chạy migration, bật worker hoặc deploy; commit tài liệu không cho phép bắt đầu chức năng.
- Chỉ Circle USDC Stellar Testnet đã pin; không phát hành USDC hoặc token VND/THB; không đụng Mainnet/quỹ/contract cũ.
- Bước tiền USDC 0,01; quote TTL 300 giây; rate DEMO-FX-1 VND 25000/1 và THB 35/1; phí dịch vụ mô phỏng 0, phí XLM riêng.
- Đề xuất starter grant một lần 500000 VND + 1000,00 THB/allowlisted user; deposit tối đa 5 USDC, withdrawal tối đa 20 USDC/operation. Reserve không phải ramp user.
- Một active source-reserve attempt, một prepared transfer attempt/ramp trong v1, một withdrawal chưa kết thúc/user. UNKNOWN và CANCEL_REQUESTED không được né bằng operation mới.
- Worker chỉ chạy khi chủ máy chủ động bật; mặc định dry-run, gửi bằng `--execute`. Giữ 5 container; thêm bind mount journal ngoài DB, không mount thư mục khóa vào BE.
- Same-origin/session/expected wallet và ownership trên mọi user endpoint; local CLI kiểm tra đúng DB demo/Testnet/identity trước mutation.
- Không công khai thông tin khóa, signed XDR hoặc journal; không reset DB/volume; dùng schema test riêng và fake signer/RPC trong automated tests.
- Kiểm tra và Docker build tuần tự; `NODE_OPTIONS=--max-old-space-size=512`, Vitest `--maxWorkers=1`; chờ người dùng nghiệm thu từng gate trước commit.

## Review Focus

- Cancel diễn ra đúng lúc operator claim hoặc người dùng ký xong: một phía thắng CAS, không vừa cancel vừa chi — B3/B4/B5.
- Balance snapshot cũ hoặc đã phản ánh outgoing: không dùng capacity cũ để cấp quá pool; chấp nhận tạm bảo thủ — B3.
- RPC timeout/404/retention, CLI trả XDR bị sửa hoặc worker restart: chỉ cùng envelope tới khi có proof, không gửi lần hai — B2/B5.
- Chain thành công rồi DB/mock bank lỗi hoặc backup DB cũ: fiat effects có thể tiếp tục đúng một lần bằng journal độc lập — B2/B6/B8.
- Đổi ví/PWA ngủ nền hoặc nguồn gửi sai token/amount/memo: không cộng fiat, không hiển thị tiền ảo là token thật — B4/B7.

---

## Thứ tự giao và nghiệm thu

**B1 gate:** Tasks B1–B3/B5 và tối thiểu giao diện nạp B7; nạp 125000 VND → 5 USDC Testnet, hết token/worker tắt phải báo đúng. **B2 gate:** B4/B6/B7 và các nhánh phục hồi. **C gate:** B8 nghiệm thu tích hợp toàn vòng. Có thể implement các task nội bộ nối tiếp nhưng không tự chuyển gate/commit khi chưa có xác nhận.

### Task B1: Cấu hình demo, quyền sử dụng và sổ fiat

**Files:** Create `packages/shared-types/src/{simulated-money,ramps}.ts`, `be/src/modules/simulated-money/{simulated-money.module,simulated-money.controller,fiat-ledger.service,fiat-ledger.service.test}.ts`, `be/test/simulated-money.e2e-spec.ts`; Modify `be/prisma/schema.prisma`, `be/src/config/env.ts`, `.env.example`, shared index, `be/src/app.module.ts`; new additive migration.

**Interfaces:** `FiatLedgerService.accounts(actor):Promise<FiatAccountView[]>`, `grantOnce(wallet):Promise<void>`, `hold(userId,currency,minor,businessKey,tx)`, `commitHold(holdId,businessKey,tx)`, `releaseHold(...)`, `credit(userId,currency,minor,businessKey,tx)`. `FiatAccountView={currency,bookedMinor,heldMinor,availableMinor,simulation:true}`. `SimulationAccess` allowlist model; account user/system XOR và unique riêng theo spec, journal businessKey unique, postings cân đối theo currency, hold có state/version. Chỉ TREASURY/CLEARING được âm; user booked/available luôn >=0. Operator grant yêu cầu user đã đăng nhập ít nhất một lần để có User/wallet mapping, không cấp lại khi đổi session.

Shared view: `RampStatus='AWAITING_OPERATOR'|'PROCESSING'|'AWAITING_SIGNATURE'|'USDC_PENDING'|'USDC_UNKNOWN'|'CANCEL_REQUESTED'|'PAYOUT_PENDING'|'PAYOUT_RETRY'|'CASH_READY'|'COMPLETED'|'FAILED'|'CANCELLED'`; `RampView={id,direction:'DEPOSIT'|'WITHDRAW',channel:'BANK'|'MONEYGRAM',status:RampStatus,quote:FxQuoteView,transfer?:{txHash:string;status:TxStatus;ledger?:string},cashReference?:string,errorCode?:string,canCancel:boolean,canReconcile:boolean,createdAt:string,updatedAt:string,simulation:true}`. Không trả signed XDR/fiat posting riêng tư hoặc alias CLI trong view.

- [ ] RED assertions: `grantOnce` gọi hai lần vẫn VND 500000 + THB 100000 minor; hold 125000 cho available VND 375000; hai debit đồng thời không tạo số dư âm; currency sai/khác owner bị từ chối; user reserve không được cấp grant.
- [ ] Run `npm run test:e2e --workspace=@tourpay/be -- simulated-money --maxWorkers=1`, xác nhận RED.
- [ ] Implement fixed grants qua operator CLI, không GET mutation/reset endpoint. Config `SIMULATED_RAMPS_ENABLED=false`, public `SIMULATION_RESERVE_ADDRESS`, CLI alias và journal path local; fail closed nếu network/address/allowlist sai. API `GET /v1/simulated-money/accounts` chỉ own account.
- [ ] GREEN: ledger recomputation = materialized account, postings sum=0/currency, origin/wallet switch guards, migration không đổi bảng tiền cũ.

### Task B2: Journal độc lập và chứng cứ classic payment

**Files:** Create `be/src/modules/ramps/{recovery-journal,classic-payment-proof,classic-payment-proof.test,recovery-journal.test}.ts`, `be/test/ramp-journal.e2e-spec.ts`, `infrastructure/stellar/simulation-recovery.ts`; Modify Docker Compose chỉ bind mount `./.local/simulation-journal:/app/.local/simulation-journal` cho BE và override đúng journal dir, giữ thư mục CLI key ngoài container.

**Interfaces:** `SimulationRecoveryJournal.stage(eventKey,snapshot):Promise<JournalRef>`, `seal(eventKey,proof):Promise<JournalRef>`, `inspect():Promise<JournalInventory>`; exclusive immutable files + fsync + checksum/parent ref. `ClassicPaymentProofReader.lookup(expected:ExpectedPayment):Promise<ClassicProofResult>`, result union `SUCCESS|FAILED|PROVEN_ABSENT|UNKNOWN`; expected gồm hash/network/source/destination/issuer/asset/amount/memo/maxTime. Không nhận SUCCESS từ caller.

- [ ] RED assertions: forged successful callback, wrong asset/recipient/memo/envelope/hash, missing history, receipt ngoài retention, file conflict/truncated file bị chặn; `NOT_FOUND` thiếu coverage trả UNKNOWN. Signed body bị đổi fee/source cũng không seal.
- [ ] Run targeted tests RED, dùng fake RPC/Horizon và thư mục temp riêng (không journal thật).
- [ ] Implement receipt đọc RPC envelope/result/ledger; fallback Horizon transaction + operations. Lưu raw proof privately và digest; dùng interval createdAt−60s đến maxTime+30s chỉ khi thật sự có coverage, ngoài ra UNKNOWN. No chain send in proof reader.
- [ ] Implement durable events cho grant/accepted ramp/holds/claims/attempt/receipt/cancel/fiat finalization; ghi trước broadcast/fiat effect, staged event không tự chứng minh DB commit. Crash ở từng boundary replay idempotent theo businessKey và proof. Operator chỉ recovery vào DB/schema mới, journal mới hơn không bị overwrite.
- [ ] GREEN: restore từ DB checkpoint cũ + journal mới tái dựng đúng một fiat effect; thiếu journal/chain evidence giữ paused. Không cần tạo private key hoặc chuyển token để chạy test này.

### Task B3: Quote acceptance và dự trữ chống vượt số dư

**Files:** Create `be/src/modules/ramps/{ramps.module,ramps.controller,ramps.service,reserve-reader,reserve-repository,reserve-repository.test}.ts`, `be/test/ramps-concurrency.e2e-spec.ts`; Add models `RampOperation`, `RampTransferAttempt`, `ReserveState`, `ReserveReservation` và FK/index/check constraints; modify FxQuotesService để bật DEPOSIT/WITHDRAW khi feature allowed.

**Interfaces:** `ReserveReader.observe():Promise<{ledger:string;spendableAtomic:string;authorized:boolean}>` dùng classic trustline LedgerKey + RPC latestLedger, trừ selling liabilities. `RampsService.create(actor,{quoteId,channel:'BANK'|'MONEYGRAM',clientRequestId}):Promise<RampView>`; amount/destination lấy từ quote/config; `get/list/cancel` kiểm tra owner. Reserve state có observation generation/time, row version, confirmed outgoing ledger watermark.

- [ ] RED assertions: pool 20 USDC nhận tối đa tổng hold 20; concurrent 15+10 không cùng thắng; observation cũ hơn watermark hoặc >10s bị từ chối; không accept deposit khi source attempt đang PROCESSING/PENDING/UNKNOWN. Thiếu USDC/trustline/fiat không tạo hold dang dở.
- [ ] Run concurrency/expiry/idempotency tests RED.
- [ ] Implement lock order reserve→ramp→fiat account, serializable bounded retries 3, không RPC bên trong transaction. Capacity conservative theo spec, finalize outgoing invalidates observation; fetch mới ledger>=watermark trước accept/dispatch tiếp.
- [ ] Implement accept quote trong 300s, frozen ramp thereafter, caps deposit 5/withdraw 20, grant/owner/allowlist check. Deposit giữ fiat+USDC cùng transaction + recovery events. Withdraw chỉ tạo operation trước ký, chưa ghi có fiat.
- [ ] GREEN: same idempotency payload trả cùng operation, khác payload/owner fail; expired quote tạo 0 effects; direct send từ ví khác hoặc không có ramp không tự cộng fiat. Unique rampId/attempt, một attempt prepared trong v1; receipt FAILED/PROVEN_ABSENT kết thúc operation, retry sau proof cuối là user tạo quote/operation mới rõ ràng, không thay envelope cũ.

### Task B4: Chữ ký rút và điều phối intent/ramp nguyên tử

**Files:** Modify `packages/shared-types/src/transactions.ts`, `be/src/blockchain/{transaction-validation,stellar-gateway,transaction-intents.service,intent-repository,transaction-reconciler}.ts`, `be/src/modules/transactions/transactions.module.ts`; Create `be/src/modules/ramps/{ramp-transition-coordinator,withdrawal-builder,ramp-transition-coordinator.test}.ts`, `be/test/ramp-withdrawals.e2e-spec.ts`.

**Interfaces:** `ChainAction` thêm `{action:'RAMP_WITHDRAW',input:{rampId:string;reserveAddress:string;amountAtomic:string}}`. `RampTransitionCoordinator.authorizeWithdrawal(actor,action,phase:'PREPARE'|'SUBMIT')`, `applyIntentProof(intentId,proof)`, `requestCancel(actor,rampId)`; API không cho phép amount/recipient khác frozen ramp. Expected memo hash = SHA256 canonical `tourpay:demo:withdraw:<rampId>:<attemptNo>`.

- [ ] RED assertions: tamper recipient/asset/amount/memo/signature, reuse different rampId, signed XDR from other wallet rejected; SUCCESS cannot persist on generic intent without linked ramp accounting. Cancel before envelope terminal; after envelope becomes CANCEL_REQUESTED, retains expected hash even if generic intent clears its public hash.
- [ ] Run new withdrawal + existing transaction tests RED.
- [ ] Implement classic Operation.payment đúng Circle issuer, source user, destination pinned reserve, amount whole cents, time bound 180s; fee cap 0,01 XLM. Persist actionInput for every new non-trip action and keep old behaviors intact. Không đổi DEMO_TRANSFER semantics hoặc fund rules.
- [ ] Implement atomic coordinator DB transitions across intent/attempt/ramp/journal; reconciler riêng theo ramp attempt theo dõi cả generic intent CANCELLED. Payment đến muộn nhưng đúng envelope/hash phải được đối soát và credit đúng một lần; chỉ PROVEN_ABSENT mới kết thúc cancel-requested. Không tạo withdrawal mới để né trạng thái chưa rõ.
- [ ] GREEN: Cancel/late reply/sleep/reload không tự gửi chữ ký; one active user transaction protection giữ nguyên; canceled/expired proof không cộng fiat; no actor/session privilege escalation.

### Task B5: Operator nạp USDC bằng CLI và journal trước gửi

**Files:** Create `infrastructure/stellar/simulated-ramps.ts`, `be/src/modules/ramps/{reserve-payout-builder,operator-dispatch,operator-dispatch.test}.ts`; Modify `package.json` thêm `demo:ramps`; reuse `infrastructure/stellar/{operator,operator-state}.ts` qua wrapper không làm yếu submit safety. Test `be/test/ramp-deposits.e2e-spec.ts` và operator unit test với fake signer.

**Interfaces:** `claimDeposit(rampId):Promise<ClaimedDeposit>` CAS AWAITING_OPERATOR→PROCESSING, cạnh tranh với cancel; `prepareReservePayment(claim,observation):PreparedReservePayment`; `verifyOperatorSigned(unsigned,signed,reserve):Transaction`; `sealAttempt(...)`; `dispatchRecordedAttempt(attemptId)` chỉ gửi recorded envelope. Worker tạo Prisma connection local, không HTTP endpoint operator mới.

- [ ] RED assertions: cancel/claim đồng thời chỉ một phía thắng; signer đổi body bị từ chối; crash trước/giữa/sau journal/DB/broadcast replay cùng hash; worker 2 không lấy source lock; UNKNOWN không tạo envelope mới; external balance/sequence đổi dừng an toàn.
- [ ] Run operator/unit + ramp-deposits E2E RED, không gọi CLI key thật hoặc mạng để gửi.
- [ ] Implement lệnh inspect/allowlist add/grant/scenario/run --once/watch/reconcile; mặc định dry-run, `--execute` mới gửi. `existingIdentity` xác minh alias đúng public reserve; never auto-generate replacement. Dùng `withOperatorLock` chung, không xóa stale lock tự động.
- [ ] Sau claim, refresh observation mới và verify đủ tổng reservation; tạo classic payment source reserve→user, cap fee/time/memo theo spec. Verify signature/body, fsync signed journal trước bất kỳ broadcast; lưu DB attempt cùng dữ liệu rồi chỉ gửi sealed XDR. Broadcast/retry/reconcile không gọi API tạo attempt mới khi hash chưa rõ.
- [ ] GREEN: receipt SUCCESS verified mới debit fiat hold + release reserve hold + update watermark + complete, cùng DB transaction. Worker tắt để chờ rõ ràng. **Gate B1:** chủ dự án bật operator có chủ đích, tự chuẩn bị pool 20 và thử ba lần nạp 125000 VND→5 USDC, chứng minh on-chain/public hash.

### Task B6: BANK/MONEYGRAM giả lập và payout đúng một lần

**Files:** Create `be/src/modules/ramps/{simulated-provider,simulated-provider.test,ramp-reconciler,ramp-reconciler.test}.ts`; Modify ramp coordinator/service/controller; Test `be/test/ramp-payouts.e2e-spec.ts`.

**Interfaces:** `SimulatedProvider.advance(ramp,scenario):ProviderOutcome`, `completeFiatPayout(rampId,proofRef,tx)`, `claimDemoCash(actor,rampId)`. Scenario chỉ CLI operator đổi: SUCCESS, REJECT_BEFORE_TRANSFER, DELAY_PAYOUT. `DEMO-MG-<operationRef>` không chứa PII hoặc trông như biên nhận đối tác thật.

- [ ] RED assertions: mock callback SUCCESS không có chain proof không credit; repeated bank payout/cash claim/reconcile sau restart credit một lần; DELAY_PAYOUT sau USDC confirmation giữ PAYOUT_RETRY/PAYOUT_PENDING, không gửi lại USDC. Người khác không claim cash voucher.
- [ ] Run payout/reconciler tests RED.
- [ ] Implement BANK payout ngay sau proof; MONEYGRAM CASH_READY rồi owner xác nhận `Giả lập đã nhận tiền`. Deposit provider reject chỉ trước sealed/processable attempt; failure sau transfer chỉ là payout retry, không terminal FAILED hoặc auto refund.
- [ ] GREEN: fiat postings cân đối và businessKey uniqueness; proof digest/quote/ramp tamper fail; same hash không credit hai ramp. Reconciler không diễn giải generic SUCCESS bằng Soroban events cho classic payments.

### Task B7: Ví mô phỏng, Hồ sơ, form nạp/rút, lịch sử và PWA

**Files:** Create `fe/src/app/wallet/ramps/page.tsx`, `fe/src/app/wallet/ramps/[id]/page.tsx`, `fe/src/features/ramps/{ramps-client,ramp-form,ramp-detail,ramp-status,simulated-accounts,ramps-ui.test}.tsx`, `fe/src/services/ramps-api.ts`; Modify `fe/src/features/wallet/connect-wallet.tsx`, `fe/src/features/profile/{profile-client,profile-wallet-summary}.tsx`, navigation nếu cần và shared TransactionFlow types; Create `fe/e2e/simulated-ramps.spec.ts`.

**Interfaces:** UI nhận `RampView`/`FiatAccountView`; quote→review→create→status, không tự tính/ghi fiat balance. Withdraw dùng TransactionFlow.run + existing wallet signature handoff; deposit user chỉ tạo yêu cầu, reserve operator ký. Owner cache keys theo wallet và operation ID.

- [ ] RED assertions: thẻ USDC/XLM và fiat riêng, luôn có `Mô phỏng — không phải tiền thật`; worker tắt hiện chờ reserve; bank 4 USDC→100000 VND, MoneyGram 3→105 THB và fake cash claim; cancel unavailable sau broadcast; UNKNOWN có đối soát, không nút lặp trả tiền.
- [ ] Run FE tests RED.
- [ ] Implement source currency/target currency/rate/rounding/fee/expiry review và receipts phân biệt payment hash thật với mã tiền giả. Không nhận số tài khoản ngân hàng thật hoặc KYC ở demo; tên tài khoản lấy profile/demo alias.
- [ ] Dùng chung SimulatedAccounts trên ví cá nhân và Hồ sơ mới; hiển thị VND/THB booked/held/available, link nạp/rút/lịch sử và thời điểm cập nhật, tách hẳn khỏi thẻ USDC/XLM. Fiat là tiền mô phỏng, không hiện như tài sản Varial. Không cộng tiền này với quỹ/USDC thành tổng tài sản. Currency options lấy từ registry/API, không hardcode thêm danh mục riêng.
- [ ] GREEN: switch wallet/logout/unanswered Varial/foreground/offline không ký hoặc credit tự động; 320/390/768/1440 px, PWA iPhone và extension. Cache invalidation cho wallet USDC sau confirmed effects, không dùng balance fiat để bật nút góp quỹ.

### Task B8: Phục hồi, triển khai và nghiệm thu tích hợp

**Files:** Create `docs/milestones/simulated-fiat-ramps.md`, `docs/runbooks/simulated-ramps.md`, operator recovery runbook và public-proof schema (chỉ public hashes/amounts); Modify README, `docs/test-matrix.md`, backup create/verify tests, `docker-compose.yml` journal mount đã định nghĩa ở B2; giữ secrets/private journal ngoài Git.

- [ ] Test restore DB cũ + journal mới: pause producer/worker; replay vào schema mới; resume attempt đã confirmed nhưng DB chưa ghi; grant/fiat payout không nhân đôi. New machine chỉ có backup cũ, thiếu journal mới phải fail closed; không xóa hoặc overwrite journal/DB cũ để “sửa”.
- [ ] Run tuần tự: build packages, all unit workspaces `--maxWorkers=1`, PG/API suites schema riêng, typecheck, lint, production build, browser E2E. Rust/contract regression chỉ khi có thay đổi chạm contract/ABI; plan này không dự kiến thay. Retain prior test evidence as baseline, không khẳng định số test mới trước khi chạy.
- [ ] Build Docker BE rồi FE, recreate app có journal mount và config mới; feature mặc định off. Inspect public config, HTTPS, manifest, old invoices/DEMOUSD/USDC history; không reset volume. Bật allowlist/feature/worker chỉ khi chủ dự án sẵn sàng tự test.
- [ ] **Gate B2:** thử VND và THB cả hai chiều; cancel, expired quote, insufficient fiat/reserve/XLM, trustline missing, concurrent deposit, double cash claim, timeout/late response, worker crash và service restart.
- [ ] **Gate C:** pool ban đầu 20; A/B/C nạp 125000 VND→5 mỗi người (pool 5), góp 15; merchant order105 THB→3; quỹ còn12; tất cả đồng thuận/nhận4→quỹ0, đóng; ba ví rút về mỗi người100000 VND (pool17); merchant rút3→105 THB mô phỏng (pool20). Phí XLM đối chiếu riêng.
- [ ] Ghi hashes, ledger, số dư/holds và fiat journal cân đối; case không có refund/withdraw thì pool chưa được bổ sung, không tự nâng pool balance. Không chạy Mainnet hoặc dùng khóa người dùng trong proof automation.
- [ ] Hướng dẫn vận hành worker/dừng/inspect/recovery, cấp token thủ công theo faucet quota, cập nhật tài liệu Canva/README nếu chủ dự án muốn bàn giao. Đợi nghiệm thu rồi mới commit; không auto push/merge/xóa nhánh.

## Self-review checklist before execution

- [ ] ClassicPaymentProof trả evidence đủ và UNKNOWN có đúng semantics; worker không dùng shortcut Soroban status-only.
- [ ] Reserve watermark/observation/holds được kiểm bằng race tests; không RPC trong serializable transaction.
- [ ] Transfer/payout/grant có journal độc lập và businessKey deterministic, khôi phục không mất dấu các attempt sau DB backup.
- [ ] RampsModule không import TransactionsModule tạo cycle: transaction module consume RampsTransitionCoordinator; ramps reconcile dùng own attempt/proof reader, không gọi ngược generic service.
- [ ] MoneyConversion/FxQuote/snapshot dùng đúng interface phần A; add partial unique/enum/check constraints trong migration thực tế.
- [ ] Các lựa chọn trong thiết kế được chủ dự án xem, và chỉ bắt đầu code khi có lệnh bắt đầu.

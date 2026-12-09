# Ghi nhận rà soát B1

B1 là gate nạp tiền mô phỏng, chưa phải gate rút/chi trả hoặc phục hồi toàn vòng. Mọi khoản USDC chỉ trên Testnet. Một reviewer độc lập đã rà soát; các lỗi Critical/Important được sửa trong một lượt, bằng các ca tái hiện RED→GREEN. Không tạo commit trước nghiệm thu thủ công.

## Các quyết định trong quá trình thực hiện

- Ruling: reuse the existing clean attached worktree after A2 merge, create codex/simulated-ramps-b1 from master — avoids duplicate dependency trees and preserves running Docker configuration location. Cost if wrong: directory name fx-ramps-ui0 remains historical; branch and docs identify B1 clearly. Existing A2 containers continue unchanged until explicit B1 deploy readiness.

- Ruling: helper task-start expects numbered headings and rejected B1; extracted the exact B1 heading/body into brief-B1.md manually, baseline4a087b0. B2 filesystem primitive is implemented before B1 fiat effects because durable stages must precede grants; no unsafe journal-less grant phase. User selected reuse of A2 wallets and existing technical reserve. No live worker broadcast/allowlist/migration yet.

- Ruling: B1 audit deliberately refuses recovery in place and full simulation replay is retained for B2/C acceptance, matching B8 recovery scope. B1 adds the journal/proof and checkpoint fail-closed prerequisites now. Cost if wrong: B1 cannot be used as a complete disaster-recovery release; operation must remain paused until later replay tooling exists.

- Ruling: review-package requires a committed range and refuses the empty HEAD range; user explicitly requires manual acceptance before committing. Captured equivalent HEAD diff plus every untracked source file in review-b1-working.diff and supplied current checkout to the one fresh reviewer. Cost if wrong: snapshot could go stale, so reviewer is read-only and subsequent changes enter the single test-backed fix pass.

- Ruling: B4 withdrawal signatures/late callbacks remain next gate — B1 exposes deposit only. Cost if wrong: user cannot withdraw simulated fiat yet.

- Ruling: B6 mock bank payout/cash collection/delay stays next gate — BANK/MONEYGRAM deposit channels do not imply withdrawal cash payout. Cost if wrong: no cash-collection demo in B1.

- Ruling: disaster replay into new schema is B2/C; B1 must block ambiguous checkpoints and retain sufficient evidence. Cost if wrong: keep worker paused until recovery tooling is ready; not a disaster-recovery release.

- Ruling: live reserve alias and balances are manual setup, now owner imported HD4 and address/balance verified read-only. No live sends before owner runs operator. Cost if wrong: acceptance waits for explicit operator execution.

- Ruling: target Windows/Docker bind durability and deployment were not exercised by reviewer; implementer will probe and smoke-test before delivery. Cost if wrong: rollout must remain off if probe fails.

- Ruling: physical iPhone/PWA/Varial acceptance belongs to owner after automated browser verification. Cost if wrong: B1 cannot be marked manually accepted until device test passes.

- Ruling: existing unrelated contract flows unchanged and outside deposit review; full application regression retained, no native contract rerun without ABI changes. Cost if wrong: automated application coverage is not new contract proof.

- Ruling: reviewer read-only, did not independently run test tools per host memory constraint. Implementer runs full suites sequentially. Cost if wrong: rely on recorded results plus owner's manual acceptance, not an independently repeated suite.

## Điểm nhỏ để sau

- inspecting a missing journal directory creates the empty directory (no financial mutations).
- heartbeat may be stale on continuously open page; history currently latest50 (owned exact-request lookup remains available).
- financial service methods remain compressed; extraction of transition steps can improve future maintenance.

## Kiểm thử

188 FE + 130 BE + 62 validator unit checks; PostgreSQL 138 và browser18 đã chạy qua. Sau sửa tích hợp controller phục hồi, các ca controller/auth chạy lại14/14, trình duyệt nạp1/1; lượt PostgreSQL đầy đủ cuối cùng sau sửa controller cũng qua 138/138. Tổng 536 kiểm thử tự động. Typecheck, lint và Docker production build qua. Chưa thay đổi contract/ABI.

Nghiệm thu thiết bị iPhone/PWA và gửi USDC thật trên Testnet do chủ dự án thực hiện. Operator không tự chạy.

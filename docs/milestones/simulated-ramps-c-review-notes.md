# Gate C — review decisions and remaining limitations

One fresh read-only review of baseline 87eb935 plus complete uncommitted C snapshot was performed. No per-task agents or second review. One implementation fix pass follows; no owner acceptance/commit is implied.

## Findings entering the single fix pass

- Source isolation (Critical): canonical URL/database/schema checks, duplicate selectors rejected; resume ownership and disjointness validated before migrations. Encoded database alias and promoted-source resume regressions.
- Checkpoint monotonicity (Critical): embedded archive journal retained and compared as subset including commit progression; legacy SQL immutable fields/claims/signatures checked before transitions. Newer checkpoint evidence cannot be cleared by an older snapshot.
- Parent junction alias (Important): validate existing ancestors physically before metadata writes, bind generated journal namespace to the selected target.
- Rolled-back mapping/claim stages (Important): require durable commit, exact checkpoint or downstream committed evidence; preserve disabled access. Ambiguity fails closed.
- Active predecessor ordering (Important): close terminal predecessors before active successors in the same SQL transaction; deterministic ordering test plus PostgreSQL lower-UUID successor fixture.
- Source DB loss (Important): offline snapshot reads existing journal/manifest under producer pause/operator lock; no DB dependency or missing-directory creation.
- Immutable checkpoint fields (Important): validate quote/network/asset/expiry/rounding, operation/attempt/intent/linkage and reserve reservation amounts before financial transitions.
- Contradictory receipt ledgers (Important): compare terminal outcome and ledger even across different provider encodings; UNKNOWN never overrides durable final proof.
- Recovered commit proof compatibility (Important): use native per-event proofs, retain provenance outside immutable financial files; recovered unsealed checkpoint-backed grant followed by normal allow/grant retries.
- Manual-resolution reporting (Important): safe stage/producer state/owned record/affected operation IDs, persistent paused status; invalidate stale public readiness proof before recheck.
- Historical active FX policy (reviewer Minor, regraded Important): selecting a historical rate by synthetic creation order affects subsequent quotes. Multiple revisions require explicit verified `--active-policy UUID`; otherwise ready remains false and target paused.
- Snapshot success before BE restart (Minor): folded into the Important reporting change; success is printed after the pause wrapper completes.

## Deferred minors

- Recovery model decoding/SQL/sealing remains dense. Validation and ordering were extracted for isolation and tests; further readability refactoring is deferred.

## Rulings and costs

- Initial reserve is measured as P, not forced to20: preserve the owner's current pool and demonstrate zero net USDC change. Cost if wrong: acceptance must use recorded starting P.
- No automatic promotion, producer start or live `.env` switch. Cost: the operator must explicitly validate and switch the entire DB/journal/identity/mount set.
- An independently retained latest checksum is the freshness boundary; no tool can certify an unanchored tail already lost everywhere. Cost: missing latest evidence requires keeping producers paused.
- Missing quote client request IDs may use deterministic historical placeholders only for recovered accepted quotes, preserving original money/rate/owner and consumption. Cost: cannot reproduce the original unrecorded quote-request ID for client retry.
- Replay credits before debits inside an isolated transaction, closes predecessors before successors, and adds pending holds after effects. Cost: reconstructed insertion timestamps are not the original event chronology; financial keys/proofs and final balances are authoritative.
- Native commit proofs are reconstructed only after exact checkpoint/chain authorization; no blanket recoveredSnapshot proof replaces normal financial proof. Cost: unsupported or ambiguous events halt recovery.
- Prepared withdrawal without a committed SQL checkpoint follows existing conservative CANCEL_REQUESTED treatment, not a replacement payment. Cost: operator may need original hash expiry/absence proof.
- Only an already durable owner-authorized MoneyGram claim is resumed; no first claim is invented. Cost: unclaimed cash remains CASH_READY and needs the owner.

## Reviewer declined scopes — explicit executor rulings

- Owner iPhone/PWA acceptance and full-cycle live signatures remain manual after implementer suites/deployment/recovery rehearsal. Cost: Gate C remains pending until the owner confirms.
- Unchanged B1/B2 signer, cancellation, wallet switching, PWA and reserve concurrency retain prior regressions and full application tests. Cost: C is not a new independent live proof of all older flows.
- No C Soroban ABI/contract change. Post-backup trip/profile/receipt data and full-cycle public certification need separate application backup/projector evidence. Cost: ramp journal cannot reconstruct unrelated lost metadata.
- Local Docker BE plus shared operator lock is the supported maintenance boundary, with no competing BE dev instance. Remote orchestration and automatic promotion remain excluded. Cost: operator must stop other producers before maintenance.
- Measured pool P supersedes the example20, with XLM fees separate. Cost: manual balance checklist uses actual initial observations.

## Diễn tập phục hồi đã kiểm chứng — 11/12/2026

Backup mã hóa mới giữ đủ 5 hóa đơn và journal 63 commit; verify tạo/dọn bản sao riêng. Diễn tập dùng backup trước B2 cùng snapshot mới hơn, giữ DB nguồn riêng. Lần đầu dừng ở migration khi phiên vận hành bị gián đoạn; lần tiếp tục cùng record đã áp dụng migration còn thiếu, replay và đối soát thành công, không đổi code hay thay DB nguồn để né lỗi.

Đã chạy lại cùng recovery record: 7 giao dịch USDC có proof, 0 UNKNOWN; 12 tài khoản fiat, 15 journal/30 posting, 5 hold, 8 ramp, 5 reservation và 7 attempt khớp nguồn theo các trường tài chính. Fingerprint 12 bảng nghiệp vụ và journal nguồn khớp trước/sau (loại riêng chainCheckedAt/fundSyncedLedger là cache polling). Không ký/gửi token hay tự chuyển app sang bản restore. Bản restore/journal riêng vẫn paused; nguồn được chạy lại sau đối chiếu.

[Public recovery subset](../../infrastructure/stellar/demo-proofs/ramps-recovery-20261211.json) chứa hash/ledger/amount Testnet, `RAMPS_ONLY`, `manualAcceptance:false`. Chưa thay nghiệm thu toàn vòng của chủ dự án.


## Cập nhật nghiệm thu — 11/12/2026

Chủ dự án đã xác nhận hoàn tất checklist toàn vòng và hoạt động đúng sau bản sửa tạo quỹ. Biên bản [Gate C](simulated-ramps-c.md) ghi nhận xác nhận thủ công; các giới hạn phục hồi và minor đã nêu vẫn được giữ nguyên.

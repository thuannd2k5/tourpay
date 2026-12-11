# Ma trận kiểm thử bàn giao Mốc 9

Ngày chạy: 02/12/2026. Các ca dưới đây đối chiếu yêu cầu T01–T30 trong kế hoạch. `cargo test -p tourpay` chạy contract trên Soroban host; BE E2E dùng PostgreSQL thật trong schema riêng; Playwright dùng fixture API. Chỉ các proof Testnet có hash/receipt mới là bằng chứng giao dịch mạng thật. Không gọi fixture trình duyệt là chữ ký iPhone thật.

Đường dẫn contract trong bảng có gốc `contracts/tourpay/src/tests/`. Lệnh và kết quả tổng hợp nằm trong [biên bản M9](milestones/09-demo-handoff.md). Log chạy cục bộ ở `.superpowers/sdd/2026-11-27-tourpay-implementation/m9-*.log` không chứa khóa và không được đưa lên Git; chạy lại bằng các lệnh trong biên bản.

| Ca | Kiểm chứng tự động và bằng chứng bổ sung | Lớp bằng chứng |
| --- | --- | --- |
| T01: bốn người góp 100 | `funds.rs::funds_four_members_contribute_100_and_keep_per_member_totals`; `demo.rs::demo_main_400_280_240_200_then_four_50_refunds_and_close`; proof M9 | Contract host + Testnet |
| T02: số tiền không hợp lệ | `funds_reject_invalid_amount_non_member_and_contribution_before_activation`; `funds_checked_arithmetic_rejects_overflow_before_token_transfer`; validators money | Host + unit |
| T03: ví ngoài nhóm | `requests_create_member_only_fixed_asset_expiry_and_no_overwrite`; `be/test/requests.e2e-spec.ts`, `trips.e2e-spec.ts` | Host + PG/API |
| T04: người tạo không tự duyệt | `approvals_two_distinct_noncreators_without_minimum_contributions` | Host |
| T05: không duyệt hai lần | Cùng test T04; `payments_any_member_executes_exactly_once_and_books_allocations_once` | Host |
| T06: một lượt chưa chi | `approvals_two_distinct_noncreators_without_minimum_contributions`; `payments_unapproved_expired_or_missing_auth_cannot_transfer` | Host |
| T07: hai người khác nhau | Cùng test T04; proof M9 có approve/execute riêng | Host + Testnet |
| T08: sửa phải duyệt lại | `requests_revision_checks_creator_version_and_deadline`; `approvals_revision_releases_and_clears_even_when_only_recipient_or_allocations_change` | Host |
| T09: tổng phần chia đúng số tiền | `requests_validate_allocation_sum_duplicates_outsiders_and_cent_precision`; validators allocations | Host + unit |
| T10: thiếu tiền/chuyển lỗi | `approvals_competing_requests_keep_last_approval_uncommitted_until_available`; `payments_failed_token_transfer_rolls_back_paid_and_allocations_and_preserves_reserve` | Host, rollback thật trong host |
| T11: QR sai network/asset/hết hạn | `fe/src/features/qr/qr.test.tsx`, `be/test/orders.e2e-spec.ts`; `orders_revision_resets_votes_but_never_extends_deadline_or_changes_payee` | Unit + PG/API + host |
| T12: QR 40 | `demo_main_400_280_240_200_then_four_50_refunds_and_close`; proof M9 `qr-pay` | Host + Testnet |
| T13: không trả QR lại | `orders_pay_atomically_once_across_two_funds`; `orders_failed_transfer_never_consumes_order_or_reserve` | Host |
| T14: mạng mất, kết quả chưa rõ | `fe/src/hooks/offline-transaction.test.tsx`, `services/transaction-flow.test.ts`, `fe/e2e/intent-abandon.spec.ts`, `be/test/transactions.e2e-spec.ts` | Unit + browser fixture + PG/API; iPhone đã nghiệm thu M8 |
| T15: ứng trước và quyết toán | `reimbursements_book_once_on_confirmation_then_pay_without_new_cost`; `settlements_owner_auth_and_immutable_equal_cost_snapshot`; proof M9 | Host + Testnet |
| T16: hoàn lỗi và thử lại | `refunds_are_self_only_once_and_failed_refund_keeps_other_receipts`; `reimbursements_transfer_failure_preserves_booked_cost_debt_and_reserve` | Host |
| T17: cách ly quỹ | `funds_are_isolated_and_direct_token_transfers_are_unallocated`; `payments_expense_overflow_and_fund_isolation_cannot_move_money` | Host |
| T18: BE cũ không quyết định tiền | `be/test/reconciliation.e2e-spec.ts`, `requests.e2e-spec.ts`; signed-envelope tests; `fund-reader`/deployment verification | PG/API + unit; RPC boundary được thay thế trong ca lỗi |
| T19: 3–10 người, chờ chấp nhận | `funds_activation_requires_three_accepted_members_and_no_pending_invites`; `funds_limit_members_to_ten` | Host |
| T20: khóa thành viên, không quyền vượt | `funds_members_must_accept_and_only_owner_invites`; `settlements_owner_auth_and_immutable_equal_cost_snapshot`; auth tests không mock toàn bộ chữ ký | Host |
| T21: chưa góp vẫn được duyệt | `approvals_two_distinct_noncreators_without_minimum_contributions` | Host |
| T22: thay người nhận/phần chia | `approvals_revision_releases_and_clears_even_when_only_recipient_or_allocations_change` | Host |
| T23: giữ tiền cạnh tranh | `approvals_competing_requests_keep_last_approval_uncommitted_until_available` | Host |
| T24: hủy/từ chối/hết hạn giải phóng | `approvals_reject_cancel_and_expire_release_exactly_once` | Host |
| T25: hạn yêu cầu và QR riêng | `approvals_expiry_boundary_blocks_votes_and_revision`; `requests_create_member_only_fixed_asset_expiry_and_no_overwrite`; `orders_revision_resets_votes_but_never_extends_deadline_or_changes_payee` | Host, thời gian ledger có kiểm soát |
| T26: thành viên bất kỳ thực thi | `payments_any_member_executes_exactly_once_and_books_allocations_once`; `payments_nested_sac_authorization_only_requires_member_root_not_contract_key` | Host |
| T27: hai quỹ cùng một đơn | `orders_pay_atomically_once_across_two_funds`; `demo.rs::paid_order_survives_archived_snapshot_restore_without_repay_or_balance_reset` | Host |
| T28: chia cent 3.34/3.33/3.33 | `requests_validate_allocation_sum_duplicates_outsiders_and_cent_precision`; validators allocations; `be/test/settlements.e2e-spec.ts` | Host + unit + PG/API |
| T29: mọi người xác nhận, nợ nộp trước | `settlements_debt_is_separate_from_frozen_contributions_and_requires_every_confirmation`; `refunds_debt_transfer_failure_does_not_record_a_payment_and_funds_are_isolated`; proof M9 negative | Host + Testnet |
| T30: TTL và dấu đã trả sau phục hồi | `demo.rs::paid_order_survives_archived_snapshot_restore_without_repay_or_balance_reset`; `be/src/blockchain/storage-maintenance.test.ts`; proof extend TTL M9 | Host phục hồi snapshot + unit SDK + extend thật Testnet; **chưa phục hồi entry đã archive trên mạng thật** |

Tuyến giao diện tổng hợp: `fe/e2e/demo-flow.spec.ts` kiểm tra 400→280→240→200→0, bốn phần chi, hoàn quỹ không bị cộng thành chi phí và phục hồi mạng không tự gửi giao dịch. `be/test/end-to-end-demo.e2e-spec.ts` kiểm tra projector/reports với PG thật, replay ba lần không nhân số tiền. Cả hai dùng dữ liệu đầu vào có kiểm soát, không thay thế proof mạng.

Proof mạng công khai: [demo M9](../infrastructure/stellar/demo-proofs/m9-20261202-a.json), [maintenance proofs](../infrastructure/stellar/maintenance-proofs/). Có thể tra mỗi hash theo mẫu `https://stellar.expert/explorer/testnet/tx/HASH`. Các lần chủ dự án nghiệm thu bằng ví nằm trong biên bản M2–M8, không suy ra đã thử lại mọi ca trên phiên bản iPhone hiện tại.

## Đa tiền tệ VND/THB (Gate A2)

| Ca | Bằng chứng tự động | Nghiệm thu còn lại |
| --- | --- | --- |
| FX01: 105 THB → 3 USDC; 1 THB → 0,03; giữ tổng phần chia | validators FX; FE fx-review/request-fx | ký thật và đối chiếu ví |
| FX02: quote expiry, binding một lượt, retry/reload | fx-quotes/fx-intents PG/API; transaction-flow FE | Cancel/đóng hộp ký iPhone |
| FX03: snapshot QR của cửa hàng, không dùng rate mới | fx-orders PG/API; fx-payments FE/browser | ảnh QR/camera và chuyển 3 USDC |
| FX04: hóa đơn và hoàn ứng gửi lại không đổi cost/proof | fx-bindings/reimbursements PG/API; expenses-ui FE | xem/tải hóa đơn; từ chối rồi lập lại |
| FX05: sửa QR/hoàn ứng không đổi linked identity; bỏ kết quả chậm sau sửa/hủy | fx-bindings PG/API; requests-workspace FE | hai người duyệt lại phiên bản |
| FX06: history đúng version/transaction, tổng tiền gốc riêng | fx-reports PG/API; fx-report FE/BE | đối chiếu báo cáo và 4 USDC/người |
| FX07: backup giữ snapshot, không dùng rate mới khi mất proof | encrypted pg_dump/pg_restore fixture trong fx-reports PG/API | recovery dữ liệu thật theo runbook riêng |
| FX08: JSONB key order, tải lại bản xem lại trước ký; hồ sơ chính xác 7 số lẻ | fx-payments/profile-wallet-summary FE; browser responsive | iPhone PWA và máy tính |

Các fixture không tự ký ví cá nhân và không thay bằng chứng giao dịch Testnet thật.

## Nạp/rút mô phỏng — Gate C

| Ca | Bằng chứng tự động | Phạm vi thủ công |
| --- | --- | --- |
| RC01: DB cũ + journal mới, replay lặp không cấp/chuyển/cộng trùng | ramp-recovery PG với schema riêng, grant/deposit/BANK/MoneyGram | diễn tập archive/chứng từ thật vào DB riêng |
| RC02: UNKNOWN rồi có proof đúng hash, không ký/gửi mới | ramp-recovery PG/fake RPC | kiểm tra snapshot/pin và nguồn không thay |
| RC03: grant stage chưa commit, snapshot mất đuôi/đổi checksum, đích live | recovery-snapshot + ramp-recovery | bảo quản snapshot mới nhất riêng với archive |
| RC04: dừng producer, lock worker, giữ bản restore paused | recovery-maintenance unit + CLI | Docker stop/start và không mở thêm BE ngoài Docker |
| RC05: public subset không lộ signed XDR/token | recovery-public-proof + encrypted backup-envelope | chỉ chia sẻ hash/ledger/số tiền công khai |
| RC06: ba người nạp5, góp15, QR3, nhận4, rút và pool trở về P | regression B1/B2, quỹ/QR/quyết toán giữ nguyên | [toàn vòng trên máy tính và iPhone/PWA](milestones/simulated-ramps-c.md) |

Không coi fixture là giao dịch thật hoặc nghiệm thu thủ công; Gate C chờ chủ dự án xác nhận.

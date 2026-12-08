# Order FX contract addendum

> **For agentic workers:** Use superpowers:executing-plans, test-first, one worker/build at a time.

User selected the contract upgrade on 07/12/2026 after the installed SDK rejected Soroban transaction memos. This supersedes the transaction Memo.hash design for ORDER only. The approved UI and request memo-marker design remain applicable.

## Design

Deploy a new immutable ABI7 contract; do not replace or upgrade contracts holding existing funds. Preserve every ABI6 method and struct, including Order and QR v1. Add `create_order_fx(actor,order_id,amount,recipient,fx_hash:BytesN<32>)` and `order_fx_hash(merchant,order_id):Option<BytesN<32>>`. The hash lives at a separate persistent DataKey::OrderFx entry, is nonzero, signed as a Soroban function argument, merchant-authorized and immutable after order creation. Plain orders return None. Keep order/hash TTL extended together. No extra wallet signature.

The backend retains CREATE_ORDER's original four-field input. A server-authorized binding selects create_order_fx internally and adds the reviewed digest as a fifth contract argument. Signed-envelope verification still enforces the original prepared body. Never put the digest in the transaction-level memo.

Order reads compare the on-chain hash, owner, scope and amount to an immutable snapshot, and require the timely accepted creation intent and matching successful creation transaction. Missing proof is unverified; existing USDC orders remain NONE. Request FX is initially enabled only for direct requests. QR derivation and reimbursement carry-forward/reopen remain A6 and cannot be enabled prematurely.

## Tasks

- [x] C1 RED contract tests: auth/nonzero hash, immutable identity/hash, plain-order None, existing payment/settlement compatibility. Run `cargo test -p tourpay -j 1 --offline`; implement the two methods and separate storage; GREEN full contract suite and WASM build.
- [x] C2 RED gateway/registry/metadata tests: exact create_order_fx arguments, no transaction memo, modified hash signature blocked, v6 rejected for FX but plain orders work, verified on-chain hash and matching creation proof. Implement ABI7 recognition, binding enablement and read-model metadata; GREEN backend and relevant E2E suites.
- [x] C3 Validate deployment tooling supports a distinct `m10-fx-usdc-v1` revision, preserving archived v6 and legacy assets. Gate A1 prepares/demonstrates XDR only; public activation/deployment follows verified builds and the user's acceptance of the foundation gate, rather than changing the running app mid-development.

No commit before acceptance; no migration against the running public schema during automated tests. The plan's remaining A5–A8 and B gates remain unchanged except references to ABI6-only/Memo.hash must follow this addendum for new FX orders.

**Kết quả 08/12/2026:** C1–C3 đã kiểm tra ở local. Contract 53/53; backend integration 113/113, gồm settlement ABI6/7 và Order FX. WASM build thành công bằng Stellar CLI 30.0.1, fingerprint trong báo cáo gate A1. C3 là chuẩn bị tooling và bảo toàn deployment registry; chưa chạy lệnh upload/deploy/activate lên Testnet.

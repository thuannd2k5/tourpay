# USDC Testnet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Quỹ và ví mới dùng USDC Circle Testnet, quỹ DEMOUSD cũ giữ đúng lịch sử và đơn vị.

**Architecture:** Cấu hình tài sản đã xác minh dùng chung; registry chấp nhận active SAC và đúng legacy SAC được lưu. FundDetail mang assetCode, yêu cầu/đơn suy tên từ token đã xác minh. Deploy instance mới cùng Wasm ABI6.

**Tech Stack:** TypeScript, NestJS, React/Next.js, Stellar SDK/CLI, Docker.

**Spec:** docs/superpowers/specs/2026-12-04-usdc-testnet-design.md

## Global Constraints

- Chỉ Testnet; Circle issuer và SAC phải chính xác như spec.
- Không sửa quỹ, bằng chứng hay số dư DEMOUSD cũ; không xóa dữ liệu.
- Không commit USDC trước nghiệm thu; không thêm passkey trong công việc này.
- Không yêu cầu hoặc xuất private key/token; người dùng tự ký trustline.

## Review Focus

- Quỹ cũ không bị gắn nhãn USDC hoặc bị registry loại sau chuyển active token.
- Ví có nhiều tài sản cùng mã USDC chỉ lấy đúng issuer Circle.
- Deployment current phải dùng active asset; history không được mở cho token tùy ý.
- Lỗi thiếu trustline của quỹ cũ phải nêu đúng tài sản cũ.
- Retry/Cancel không tạo thêm giao dịch; QR cũ không được thanh toán bằng quỹ khác token.

### Task 1: Active asset và legacy registry

Files: shared-types assets/transactions/funds, be blockchain asset-config/demo-config/deployment-registry/fund-reader/stellar-gateway, funds/reports services.

Interfaces: `AssetCode`, `TESTNET_USDC`, `FundDetail.assetCode?`, `WalletBalanceView.assetBalance?`; legacy API balance alias giữ tương thích tạm. Registry nhận optional legacy SAC đã xác minh, active record vẫn phải khớp active SAC.

- [x] Viết và chạy RED: USDC sai issuer/SAC/mạng bị chặn; mixed deployment đúng được giữ; active sai asset bị chặn; balance/trustline dùng đúng code+issuer.
- [x] Cài tối thiểu, kiểm tra GREEN rồi chạy BE suite.

### Task 2: Giao diện đúng tài sản

Files: wallet/funds/requests/expenses/settlements/reports/history/merchant/qr/trips; shared-types asset labels.

Interfaces: FundDetail.assetCode; label theo RequestView.token và OrderView.token; form nhận assetCode tùy chọn, default active USDC; truyền legacy assetCode từ quỹ.

- [x] Kiểm thử RED tên tài sản của quỹ/yêu cầu cũ và mới; ví mới trustline/faucet.
- [x] Cập nhật UI, build/typecheck, FE suite và Playwright GREEN.

### Task 3: Thiết lập, triển khai và hướng dẫn

Files: infrastructure/stellar configure-usdc/deploy-funds/demo-config/seed helpers, env alias, public config/deployments, runbook.

- [x] Thêm script kiểm tra USDC có thật, archive public config cũ trước active switch, deploy revision `m7-settlements-usdc-v1` cùng Wasm; không cấp giả USDC.
- [x] Đối chiếu CLI/RPC Testnet, contract token/metadata, giữ deployment cũ; cập nhật pin công khai cục bộ mà không in .env.
- [x] Build Docker FE/BE, xác nhận readiness, config USDC và đọc lại quỹ cũ qua kiểm tra phù hợp; giữ DB/storage/tunnel.
- [x] Chạy toàn suite/lint/typecheck, rà soát diff và ghi giới hạn: người dùng tự ký/cấp faucet trước tiền thật trên Testnet. Chưa commit USDC.

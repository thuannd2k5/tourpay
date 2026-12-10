# B2 — Rút USDC Testnet và chi trả fiat mô phỏng

Phạm vi: task B4/B6/phần còn lại B7 của kế hoạch simulated-ramps. Người dùng tự ký classic payment Circle USDC về reserve đã pin; không thay đổi contract/ABI, DEMO_TRANSFER hoặc nghiệp vụ quỹ. Withdrawal, intent, attempt, receipt và fiat finalization được điều phối qua RampTransitionCoordinator và durable ledger transaction.

Migration bổ sung nullable fiatHoldId cho withdrawal, providerScenario và liên kết attempt→intent; ràng buộc một withdrawal active/user. Deposit giữ nguyên fiat/reserve holds. Tiền VND/THB chỉ là sổ mô phỏng, USDC/XLM tách riêng.

BANK ghi có sau proof; MONEYGRAM cần owner claim phiếu DEMO-MG-. Payout retry không tạo lần chuyển USDC khác. Cancel sau prepare giữ expected hash dù generic intent CANCELLED; poller theo ramp vẫn đọc được late payment. UNKNOWN không mở operation thay thế; chỉ complete coverage proof mới kết thúc hủy. Bản nháp FE giữ clientRequestId theo ví và explicit retry, không tự POST/ký/nhận tiền sau reload.

Kiểm thử: PostgreSQL riêng với fake RPC/signer (không chuyển token live), thực thi actual intent service, owner guards, late cancellation, double cash claim, delayed payout, atomic rollback khi SQL lỗi sau chain proof và tiếp tục từ durable receipt khi provider không còn lịch sử; FE draft/status và browser responsive. Số liệu đầy đủ ghi sau vòng xác minh cuối. Chờ chủ dự án kiểm thử Varial/PWA trước commit+push; chủ dự án tự merge master.

## Xác minh triển khai

Đã chạy tuần tự FE194, BE133, validators62, PostgreSQL151 và browser20: tổng560 ca qua; typecheck, lint, build production và Docker BE→FE qua. Hai luồng browser BANK/MONEYGRAM đi qua signer giả có chữ ký đúng, đổi ví, phản hồi muộn và reload, mỗi luồng chỉ submit1 lần. Snapshot mobile/desktop đã được xem.

Migration 20261209140000_withdrawal_ramps đã áp dụng. Container audit xác nhận journal và tài khoản cũ hợp lệ, nạp/rút bật. Tất cả16 bảng cũ đối chiếu giữ nguyên số dòng, fingerprint FiatAccount/FiatPosting không đổi;5 hóa đơn cũ vẫn giữ. Backup mã hóa và journal copy riêng tư đã lưu trước deploy. HTTPS /, /wallet/ramps, manifest trả200; protected ramps/config trả401 khi chưa đăng nhập.5 container chạy, BE/FE/PG healthy. Agent chưa ký hoặc chuyển USDC live, chưa chạy worker dự trữ.

B2 sẵn sàng nghiệm thu thủ công tại https://app.tourpay.xyz/wallet/ramps; chưa commit/push/merge. Gate C và physical iPhone/PWA/Varial acceptance chưa được đánh dấu xong.

## Nghiệm thu thủ công B2

Ngày 2026-12-10, chủ dự án xác nhận đã kiểm thử thành công BANK 4 USDC→100000 VND, MONEYGRAM 3 USDC→105 THB với bước xác nhận nhận tiền, Cancel trước gửi, reload/đối soát chống trùng trên máy tính và iPhone/PWA. Xác nhận này là kết quả người dùng báo lại; không thay bằng chứng chain độc lập. B2 đủ điều kiện commit; khi commit sẽ push theo chỉ dẫn thường trực, chủ dự án tự merge master. Mốc C tiếp theo tập trung nghiệm thu toàn vòng và phục hồi, không bổ sung tích hợp ngân hàng/MoneyGram thật hoặc thay đổi hai kênh mô phỏng.

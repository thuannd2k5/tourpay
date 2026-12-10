# Rà soát B2 và quyết định triển khai

Một reviewer độc lập đọc toàn bộ diff B2, không sửa nguồn hoặc chạy song song bộ kiểm tra. Có một lượt sửa các lỗi Critical/Important bằng ca tái hiện trước khi sửa; không thực hiện lượt review thứ hai.

## Các nhánh đã sửa

- Kết quả UNKNOWN đến muộn không ghi đè attempt đã có proof cuối (ca hai lần đối soát chồng nhau).
- Phục hồi exact signed XDR đã stage nhưng SQL rollback; không ký hoặc broadcast trong recovery.
- UUID request của create/prepare withdrawal phải ở dạng chữ thường trước khi hash, lập key hoặc journal; từ chối định dạng không canonical trước mọi effect.
- Phục hồi chuẩn bị/hủy bị ngắt dựa trên frozen action/envelope/owner/hash/memo/ID. Withdrawal không còn stage claim riêng trước prepared; deposit claim không đổi.
- Phiếu MoneyGram đã được chủ ví xác nhận nhưng SQL rollback được tiếp tục từ authorization riêng tư và proof đúng. Không tự nhận một phiếu chưa từng được chủ ví xác nhận.
- FE giữ original ID khi kết quả chưa rõ; API từ chối dứt khoát có trạng thái nháp riêng và thao tác quay lại chỉnh sửa. Bản nháp lỗi chỉ bỏ khi người dùng chủ động xác nhận đã kiểm tra lịch sử.
- Poller bắt lỗi đầu tick, xoay batch theo ID để không bỏ đói yêu cầu sau; lỗi một withdrawal không chặn batch giao dịch khác.
- Inventory kiểm tra cả intent/attempt/ramp/hash/signature/ledger và trạng thái proof, bao gồm public hash null khi hủy và late success.
- Browser fixture BANK và MONEYGRAM giữ đúng quote/channel/amount và đi qua signer, wallet switch, phản hồi muộn, reload, explicit submit/claim.
- Làm mới cache USDC ngay khi thấy transfer SUCCESS, độc lập thời điểm cộng fiat.

## Rulings I made

- Tái dùng worktree sạch hiện có, nhánh codex/simulated-ramps-b2 từ B1 đã nghiệm thu. Chi phí: tên thư mục fx-ramps-ui0 vẫn là tên lịch sử; nhánh và tài liệu thể hiện đúng B2.
- Review dùng diff working tree và toàn bộ nguồn mới thay cho commit range vì chủ dự án yêu cầu nghiệm thu rồi mới commit. Chi phí: snapshot chỉ phản ánh trước lượt sửa; các sửa tiếp theo được kiểm chứng bằng RED→GREEN và toàn bộ suite, không một reviewer thứ hai.
- Chuẩn bị chưa commit SQL được phục hồi theo hướng bảo thủ: khôi phục exact attempt và intent CANCELLED, ramp CANCEL_REQUESTED. Không phát replacement envelope hoặc tự gửi. Chi phí: lỗi prepare có thể phải đợi hết hạn và đủ bằng chứng không được đưa vào chuỗi trước operation mới.
- B2 phục hồi đúng operation bằng receipt/authorization durable; disaster replay sang schema mới vẫn là gate C. Chi phí: chưa coi đây là bản nghiệm thu phục hồi toàn hệ thống.
- Physical iPhone/PWA/Varial và chuyển Testnet thật do chủ dự án thao tác nghiệm thu. Chi phí: kiểm thử tự động và viewport không thay thế thiết bị thật.
- Deployment, migration, nhật ký riêng, số dư và độ bền host do người triển khai xác minh sau review. Chi phí: không suy ra đã triển khai từ việc tests pass; chưa tự gửi USDC để tạo bằng chứng.
- Không đổi ABI/contract nên không rerun native contract suite; application regression vẫn chạy. Chi phí: không có bằng chứng contract mới trong B2.
- Reviewer không lặp lại tests/build theo giới hạn RAM; người triển khai chạy tuần tự và đọc kết quả. Chi phí: runtime evidence do người triển khai cung cấp, chưa phải suite chạy độc lập bởi reviewer.

## Deferred minors

- Một số lỗi/nhãn rỗng trong service và lịch sử vẫn dùng từ nạp.
- Poll cùng outcome CASH_READY/delayed payout vẫn có thể tăng version và ghi lại stage đã có.
- Validator bản nháp RESOLVED chưa kiểm tra đầy đủ quoteId/rampId trước hiển thị link; API tiếp tục xác thực ownership và ID.

## Phạm vi nghiệm thu

Các ca PG riêng đã tái hiện độc lập các lỗi trước khi sửa; bộ B2 13/13, poller3/3 và FE recovery4/4 đã qua sau sửa. Số liệu toàn suite, browser cuối và smoke deployment được bổ sung khi hoàn tất. Không commit/push trước nghiệm thu thủ công B2; khi chủ dự án yêu cầu commit sẽ push kèm theo, chủ dự án tự merge master.

## Xác minh triển khai

Đã chạy tuần tự FE194, BE133, validators62, PostgreSQL151 và browser20: tổng560 ca qua; typecheck, lint, build production và Docker BE→FE qua. Hai luồng browser BANK/MONEYGRAM đi qua signer giả có chữ ký đúng, đổi ví, phản hồi muộn và reload, mỗi luồng chỉ submit1 lần. Snapshot mobile/desktop đã được xem.

Migration 20261209140000_withdrawal_ramps đã áp dụng. Container audit xác nhận journal và tài khoản cũ hợp lệ, nạp/rút bật. Tất cả16 bảng cũ đối chiếu giữ nguyên số dòng, fingerprint FiatAccount/FiatPosting không đổi;5 hóa đơn cũ vẫn giữ. Backup mã hóa và journal copy riêng tư đã lưu trước deploy. HTTPS /, /wallet/ramps, manifest trả200; protected ramps/config trả401 khi chưa đăng nhập.5 container chạy, BE/FE/PG healthy. Agent chưa ký hoặc chuyển USDC live, chưa chạy worker dự trữ.

B2 sẵn sàng nghiệm thu thủ công tại https://app.tourpay.xyz/wallet/ramps; chưa commit/push/merge. Gate C và physical iPhone/PWA/Varial acceptance chưa được đánh dấu xong.

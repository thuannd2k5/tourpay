# Mốc 9 — kiểm thử tổng hợp, vận hành và bàn giao demo

Trạng thái: **chủ dự án đã nghiệm thu thành công ngày 02/12/2026**. Phạm vi TP20–TP21, giữ nguyên ABI6/token/quỹ cũ; không triển khai M10. Chủ dự án chọn máy hiện tại + link HTTPS tạm ngày 02/12/2026.

## Phần bổ sung

- [Ma trận T01–T30](../test-matrix.md), [kịch bản demo](../demo-script.md), fixture chạy riêng không ghi đè proof M7. Testnet mới quỹ 12470818363045724803: 400→280→240→200→0; quỹ 13623739867652571779: nợ 40, ba người nhận 50, đóng về 0. Chỉ bốn ví vận hành tự ký, không dùng khóa ví người dùng.
- Hai bài contract mới cho tuyến chính và phục hồi snapshot giữ paid marker; PG projector/reports replay không nhân chi phí; browser report qua các mốc số dư và mất mạng.
- Inventory, inspect, unsigned extend/restore và CLI ký ngoài API với journal/hash cố định. Đã extend Order đã trả trên Testnet, không đổi hạn QR hay chuyển tiền.
- Backup AES-GCM, PG/S3 phục hồi vào DB/prefix mới, kiểm checksum và vô hiệu hóa session. Cấu hình S3 trong container dùng hostname nội bộ.
- [Triển khai](../runbooks/deployment.md), [TTL/restore](../runbooks/ttl-restore.md), [recovery](../runbooks/recovery.md).

## Chạy lại kiểm tra

```powershell
npm run lint
npm run typecheck
npm test
npm run test:e2e --workspace=@tourpay/be
cargo test -p tourpay
stellar contract build
npm run build
npm run test:e2e --workspace=@tourpay/fe
```

Không chạy nhiều Vitest đồng thời trên Windows. BE E2E dùng schema riêng và dọn sau mỗi suite, không reset public. Browser dùng Edge/headless và API fixture; đọc dữ liệu thật qua HTTPS được kiểm tra riêng, không gọi fixture là giao dịch tiền thật.

Ngày 02/12/2026, sau một lượt review độc lập và một lượt sửa có kiểm thử tái hiện: unit **289** (FE145/BE100/validators44), PostgreSQL/API **86**, Rust **52**, Playwright **11** đạt; lint, typecheck, production build, cargo fmt và Wasm build đạt. Hash Wasm giữ nguyên như deployment, không nâng cấp contract. [Bằng chứng tổng hợp công khai](../../infrastructure/stellar/demo-proofs/m9-20261202-a-verification.json).

Docker FE/BE đã build và chạy healthy với volume PG/S3 cũ. Qua HTTPS thật: trang/chunks/manifest/readiness tải được, WalletConnect mở pairing và hủy được; báo cáo cả hai quỹ M9 đọc qua Nest/PG/RPC, không có page error tại 360/390/768/1440 px. Chứng từ cũ tải có xác thực sau restart app, khớp SHA-256, request không đăng nhập bị từ chối. Đây là browser Edge tự động, chưa thay nghiệm thu iPhone M9.

Sao lưu/khôi phục thật: 5 tệp được kiểm chứng với DB, tất cả tham chiếu sang prefix mới, session/challenge khôi phục bị vô hiệu hóa. Fingerprint các bảng tiền/Trip/TripMember/ReceiptUpload và checksum toàn bộ object gốc không đổi; DB/prefix kiểm thử đã dọn. Hai archive cố tình thiếu/hỏng tệp trước sửa từng bị báo verified; sau sửa đều bị từ chối. Các tệp riêng tư và khóa vẫn ngoài Git.

Review phát hiện bốn điểm quan trọng, đã sửa: đối chiếu chứng từ với DB; kiểm tra lỗi từng object khi dọn và chỉ báo thành công sau cleanup; đọc journal trước gate/simulation để tiếp tục restore đã lên mạng; ràng buộc đúng source/operation/TTL/fee/hash/footprint trước ký và khi đọc lại journal. Test hồi quy chứng kiến thất bại rồi đạt; không dùng một lượt review thứ hai thay kiểm thử.

Hai điểm nhỏ để lại: wrapper demo tính metadata từ deployment hiện tại nhưng child vẫn pin deployment M7 (hiện cùng ID; cần đồng bộ khi đổi deployment); cụm “bốn ví vận hành” ở mô tả trên chỉ bốn thành viên, ví cửa hàng vận hành cũng ký tạo Order. Không có khóa ví người dùng được dùng trong proof tự động.

## Giới hạn được giữ khi nghiệm thu

Link HTTPS tạm phụ thuộc máy/tunnel và phải kết nối lại ví khi đổi domain. Backup hiện là công cụ demo local, chưa có lịch/retention/giám sát tự động. Inventory CLI chỉ bao phủ scope proof đã chỉ định; muốn vận hành dài hạn cần danh sách mọi key/deployment. T30 có host snapshot restore và extend mạng thật, chưa có archive/restore thật trên Testnet. Lịch sử cũ thiếu metadata vẫn báo thiếu. Giữ giới hạn M8 về quyền truy cập toàn bộ Figma, trạng thái hiển thị hoàn thành hướng dẫn, Android thật chưa nghiệm thu và PWA online không offline shell.

Chủ dự án đã xác nhận kiểm thử và nghiệm thu thành công ngày 02/12/2026 đối với bốn nhóm bàn giao: (1) mở bản deploy trên máy tính/Safari/PWA iPhone và kết nối đúng ví Testnet; (2) dữ liệu chuyến đi cũ, thành viên, số dư, báo cáo và hóa đơn; (3) thanh toán QR nhỏ, tiền quỹ giảm và cửa hàng tăng đúng một lần; (4) Cancel chữ ký rồi tải lại không đổi tiền/không tự gửi lại. Đây là kết quả người dùng báo, không tự điền hash giao dịch, model thiết bị hoặc phiên bản phần mềm mới. Nghiệm thu không đồng nghĩa archive/restore Testnet thật hoặc các giới hạn ghi trên đã được kiểm chứng bổ sung. Chủ dự án đã yêu cầu chốt commit Mốc 9 sau nghiệm thu. Không thực hiện Mốc 10 hoặc thay đổi hosting/DNS trong bước chốt này.

## Chốt sau nghiệm thu

Chủ dự án yêu cầu commit Mốc 9 và hướng dẫn ổn định địa chỉ triển khai. Chạy lại unit, PG/API, browser, Rust/Wasm, lint/typecheck/build trước commit; kết quả được ghi trong nhật ký cục bộ `m9-precommit-*.log`. Giữ nhánh `codex/moc-9-demo-handoff`; không tự push/merge. [Hướng dẫn địa chỉ cố định](../runbooks/deployment.md#giữ-địa-chỉ-cố-định-trên-máy-hiện-tại) được bổ sung; chưa mua domain/tạo named tunnel/thay DNS.

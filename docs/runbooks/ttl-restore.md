# Duy trì TTL và phục hồi Soroban storage

TTL là thời gian lưu entry theo ledger, **không phải hạn thanh toán**. QR giữ `expires_at` riêng; restore không gia hạn đơn, không xóa dấu đã trả và không đặt số dư về 0. Entry không trả về có thể thiếu hoặc archive: dừng thao tác tiền và tra inventory, không khởi tạo một Fund mới cùng ID.

## Inventory và kiểm tra

```powershell
npm run demo:storage -- inspect infrastructure/stellar/demo-proofs/m9-20261202-a.json
```

Lệnh chỉ đọc, xác minh Testnet/deployment/Wasm và in key XDR công khai, ledger/TTL/trạng thái. Bao gồm instance/code, TotalAccounted, SAC instance/balance; Fund/Request/Expense/Receipt, chỉ mục/open requests/reimbursements/settlement và Order toàn contract. `LOW_TTL` mặc định dưới 100.000 ledger; `MISSING_OR_ARCHIVED` không có nghĩa số tiền bằng 0. Những chỉ mục tùy chọn có thể chưa từng được tạo.

CLI này tạo inventory từ **proof ABI6 được chỉ định**, không tự khám phá tất cả quỹ/đơn trong mọi deployment. Class `storageInventory` hỗ trợ các ABI đã đăng ký 2–6; vận hành lâu dài phải xuất danh sách đầy đủ từ DB/journal/metadata, bao gồm deployment cũ và mọi Order đã trả. Không chỉ chăm sóc quỹ đang hoạt động. Thiếu danh sách thì chưa thể tuyên bố toàn hệ thống đã được duy trì TTL.

## Gia hạn một key, ký bằng ví vận hành

Lấy alias hiện có trong public demo config và đúng tên key từ inspect:

```powershell
npm run demo:storage -- extend infrastructure/stellar/demo-proofs/m9-20261202-a.json tourpay-16b4bdfe-an order:GAKEY7JIZWKIFGHFBTZDCJQHLS2XY7KXZBOGUKDHN2LQNNZ2JJENXJKF:BKK-M9-20261202-A
```

Mỗi lần chỉ chọn một key. Alias phải tồn tại và đúng địa chỉ public; không tạo khóa thay thế. Lệnh dựng unsigned `extendFootprintTtl`, cap phí 1 XLM Testnet, ký bên ngoài API bằng CLI của máy, lưu journal trước gửi rồi đối chiếu hash. Không có operation chuyển tiền/approve trong giao dịch. Retry cùng lệnh/cycle dùng cùng hash. Một chu kỳ bảo trì sau đó thêm tham số cuối như `ttl-20261210`, chỉ sau khi đối chiếu lần trước; không dùng cycle mới để né trạng thái chưa rõ.

Ngày 02/12/2026 đã gia hạn Order đã trả của proof M9: TTL 6161230→7040399, hash `3a7e9cf8255bf9e6b347fd359abdd1c8ca8741fb2a5124b9e12be763f1e71ab2`. Public proof ở `infrastructure/stellar/maintenance-proofs/`. Mạng lúc kiểm tra có max TTL 3.110.400, min persistent TTL 120.960 ledger; đây là cấu hình tại thời điểm kiểm tra, không dùng làm hằng nghiệp vụ.

## Restore

Lệnh tương tự, thay `extend` bằng `restore` và chọn key inspect báo thiếu/archive. Restore chỉ chạy sau khi đối chiếu proof/inventory và xác định đúng key đã tồn tại. Entry đang live bị từ chối restore. Thứ tự: code/instance cần thiết, dữ liệu tiền/quỹ/chỉ mục/receipt, rồi dấu Order và SAC balance cần thiết; kiểm tra lại toàn bộ trước bật chi/hoàn. Không gửi thanh toán trong cùng công việc bảo trì. Xác minh số dư, reserved/outstanding, reconciliation, cờ paid và thử replay bằng simulation; không ký một lần chi mới để thử dấu chống trùng.

Test T30 mới phục hồi snapshot host có TTL đã hết, giữ nguyên payload ledger rồi thử trả lại cùng yêu cầu và cùng Order ở quỹ khác: đều bị chặn, số dư không reset. **Đã extend thật trên Testnet; chưa gây archive và restore thật trên Testnet.** Việc drop auth nonce trong helper chỉ phục vụ RNG mock của host mới, không xóa dữ liệu nghiệp vụ. Chưa có lịch tự động duy trì TTL/monitoring 24/7; M10 chỉ triển khai khi có nhu cầu.

Tham khảo chính thức: [Stellar CLI restore cookbook](https://developers.stellar.org/docs/tools/cli/cookbook/restore-contract-storage), [snapshot tests](https://developers.stellar.org/docs/build/guides/testing/differential-tests-with-test-snapshots).

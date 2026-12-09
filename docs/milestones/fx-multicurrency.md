# Gate A2: giao diện và luồng đa tiền tệ

Gate A1 đã được chủ dự án xác nhận và commit tại `7926deb`. A2 bổ sung nhập VND/THB, bản xem lại đã chốt, cửa hàng/QR, hoàn ứng và báo cáo theo snapshot. Hồ sơ đọc số USDC/XLM thực của từng ví với độ chính xác 7 chữ số, không cộng tiền trong quỹ hoặc tiền giả lập vào một tổng.

## Bằng chứng tự động

- FX canonical content, quyền sở hữu, one-use binding, submit/retry và chữ ký cũ được kiểm tra bằng unit/API tests.
- QR requester dùng snapshot cửa hàng đã xác minh, không dùng lại quote của cửa hàng hoặc tỷ giá mới.
- Hoàn ứng mở lại giữ nguyên memo/proof/chi phí, dùng binding mới và kiểm tra đúng phiên bản đã kết thúc.
- Báo cáo tách VND/THB, loại pending, không nhân đôi hoàn ứng; dữ liệu cũ không bị áp tỷ giá giả.
- Backup fixture phục hồi dữ liệu FX vào database tách biệt và kiểm tra thiếu proof.
- Kiểm tra responsive ở 320/390/768/1440 và các luồng PWA/Cancel hiện có. Playwright 17/17, gồm fixture FX responsive; đây là bằng chứng trình duyệt có kiểm soát, chưa phải ký thật trên iPhone.

## Chủ dự án ký nghiệm thu trên bản đã cập nhật

1. Dùng chuyến đi mới trên contract ABI7: ba ví góp 5 USDC/người.
2. Cửa hàng tạo đơn **105 THB → 3 USDC**. Khách quét và xem tiền gốc/tỷ giá, chia 35 THB/người. Hai người duyệt rồi thanh toán đúng một lần; quỹ còn 12 USDC, cửa hàng tăng 3 USDC.
3. Một quỹ riêng: khoản trực tiếp **75.000 VND → 3 USDC**, thử chia đều và phần riêng USDC. Sửa sau một lượt duyệt: phiên bản tăng, duyệt trở về 0/2.
4. Hoàn ứng kèm hóa đơn THB/VND: xem/tải tệp; từ chối rồi lập lại cùng khoản, duyệt và hoàn tiền. Kiểm tra chi phí chỉ ghi một lần và về đúng người ứng.
5. Thử Cancel, đóng hộp ký, tải lại và mất mạng: giữ nguyên lượt đang mở; không tự gửi giao dịch mới. Bỏ lượt chưa gửi rồi thử lại một đơn vẫn còn hạn.
6. Báo cáo/lịch sử hiện tiền gốc đúng nhóm tiền, tổng USDC và phần chia khớp. Với luồng 15−3, quyết toán nhận 4 USDC/người rồi đóng quỹ.
7. Mở quỹ/QR/hóa đơn USDC và DEMOUSD cũ; kiểm tra hồ sơ, đổi tên, đổi ví, số dư và giao diện iPhone PWA/máy tính.

Bản A2 đã chạy tại https://app.tourpay.xyz. Backend/Frontend healthy; HTTPS, proxy, manifest/icons và FX session guard đã kiểm tra. Dữ liệu ứng dụng và checksum hóa đơn giữ nguyên; đọc lại thành công quỹ USDC ABI6 và DEMOUSD ABI6. Chủ dự án xác nhận đã hoàn thành nghiệm thu A2 và yêu cầu commit ngày 09/12/2026. Phần B chưa bắt đầu; chưa push/merge.

## Kết quả triển khai và rà soát

- Unit: FE 185/185, BE 118/118, validators 62/62. PG/API 118/118. Tổng 500 kiểm tra gồm 17 Playwright; typecheck, lint và production build đạt. Contract ABI7 đã được kiểm tra native 53/53 và WASM tại gate A1, fingerprint giữ nguyên trong A2.
- Một lượt review độc lập: 4 Important đã tái hiện RED rồi sửa GREEN (đối chiếu canonical trước tiếp tục ký; lịch sử đúng phiên bản/transaction; hủy kết quả chậm khi sửa QR; đối chiếu mã order/expense cho mọi phiên bản).
- Điểm nhỏ còn lại: bản xem lại tạo QR lặp khối thông tin tỷ giá; chỉ ảnh hưởng trình bày.
- Các lựa chọn: phần riêng nhập bằng USDC nên người nhập tiền gốc cần đối chiếu ở bản xem lại; hoàn ứng lập lại có binding riêng nhưng giữ snapshot/memo/proof gốc, thiếu proof sẽ bị chặn; báo cáo chỉ cộng tiền gốc lịch sử theo từng đồng, chưa có quy đổi ước tính theo tỷ giá mới; triển khai ABI7 theo lựa chọn và nghiệm thu A1 của chủ dự án, giữ rollback images và backup.
- Không suy ra đã kiểm thử ký cá nhân, camera hoặc handoff iPhone thật từ fixture. Ngân hàng/MoneyGram/nạp-rút mô phỏng chưa bật.

Contract mới: CDBMDHC467GYQV32N2NYFBPNWX4HPDPPCMTH42VH6CYL3BBRF6BNRD2H, revision m10-fx-usdc-v1, ledger 6145048. [Biên nhận triển khai](https://stellar.expert/explorer/testnet/tx/b6f69ad67c6bbc9ecd454f6f7ea3c1d441af049320fee72bd18cdca63c543d0a). Registry lịch sử được giữ nguyên; không nâng cấp contract đang giữ tiền.

Backup dữ liệu thật: 5 objects mã hóa, SHA256 0c51dfc60427e3dabc0f9eb4346f27242540ea62f3334d4ef708d01619f1bbb1. Khóa và archive nằm ngoài Git. Chỉ BE và FE được recreate; PostgreSQL, kho hóa đơn và tunnel tiếp tục dùng volume/cấu hình hiện có.

## Chốt nghiệm thu 09/12/2026

Chủ dự án báo đã nghiệm thu xong và cho phép commit A2. Trước commit, đối chiếu 56 file mã nguồn/kiểm thử/cấu hình với cả hai container đang chạy: nội dung trùng khớp bản được nghiệm thu; tỷ giá trong code vẫn giữ DEMO-FX-1. Kiểm tra các kết quả 500 bài kiểm tra đã đạt, staged diff và mẫu secret trước khi lưu Git. Các điểm trình bày nhỏ đã ghi ở trên được giữ trong biên bản; phần ngân hàng/MoneyGram/nạp-rút mô phỏng là giai đoạn B tiếp theo.

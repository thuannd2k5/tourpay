# Đa tiền tệ — bàn giao nền tảng A1

Ngày cập nhật: 08/12/2026. Nhánh làm việc: `codex/fx-ramps-ui0`.

**Trạng thái:** hoàn tất kiểm tra tự động, chờ chủ dự án nghiệm thu gate A1. Chưa commit, push, migrate dữ liệu đang dùng, deploy contract hoặc cập nhật ứng dụng trên tên miền.

## Phần đã xây dựng

- Danh mục VND/THB dùng chung; nhập tiền và quy đổi bằng số nguyên, giữ nguyên bước nghiệp vụ 0,01 USDC.
- Báo giá từ máy chủ, thuộc đúng người dùng, có hạn 300 giây và giữ nguyên tỷ giá đã chấp nhận khi có chính sách mới. Nạp/rút qua API vẫn tắt cho tới phần B.
- Bản xem lại có mã xác minh ràng buộc số tiền, tỷ giá, người nhận, phần chia, quỹ và phiên bản. Request trực tiếp dùng trường mô tả đã có; ví ký đúng nội dung này.
- Prepare và submit lưu cùng binding; kiểm tra lại quyền/thông tin FX khi gửi lần đầu hoặc gửi lại cùng giao dịch. Lượt chưa rõ kết quả tiếp tục tra cùng mã giao dịch.
- Contract ABI7 bổ sung `create_order_fx` và `order_fx_hash`. Mã FX được lưu riêng theo cửa hàng/mã đơn, không ghi đè, không làm đổi cấu trúc Order hoặc QR v1. Đơn USDC thuần và các phương thức ABI6 vẫn được giữ.
- Đọc Order FX phải khớp mã trên contract, số USDC, tài sản, phạm vi và bằng chứng tạo đơn thành công. Nguồn đọc mã không được cũ hơn lần đọc Order. Chưa đủ bằng chứng thì không khẳng định đã xác minh.
- Máy chủ hỗ trợ đọc và cho phép quyết toán đúng quyền trên cả ABI6 và ABI7.

## Các ví dụ đã kiểm tra

| Trường hợp | Kết quả phải có |
| --- | --- |
| Chi 105 THB, tỷ giá giả định 35 THB/USDC | 3,00 USDC |
| Chi 1 THB | Làm tròn lên 0,03 USDC; chia ba người 0,01/người |
| Quy đổi nạp 251 VND | Làm tròn xuống 0,01 USDC; chỉ kiểm tra phép tính ở phần A |
| Quy đổi rút 4 USDC | 100.000 VND; chỉ kiểm tra phép tính ở phần A |
| Chuỗi âm, exponent, dấu phân cách không rõ, số quá lớn | Bị từ chối |
| Báo giá chưa chấp nhận, quá 300 giây | Không chuẩn bị lượt ký mới |
| Báo giá đã được chấp nhận đúng hạn | Giữ đúng snapshot cho cùng attempt, không thay bằng tỷ giá hiện tại |
| Đổi người nhận, số tiền, phần chia hoặc binding | Bị chặn |
| Thiếu/hỏng metadata của request FX | Chặn duyệt/trả, vẫn cho hủy theo quyền cũ |
| Lượt ký đã bỏ/thất bại/hết hạn | Không tự biến thành phiên bản FX có hiệu lực trên chain |
| Gửi lại sau lỗi mạng, metadata không còn xác minh được | Không broadcast thêm; tiếp tục đối soát |
| Sửa mã hash FX trong XDR đã chuẩn bị | Chữ ký/giao dịch bị từ chối |
| Đơn mới có FX nhưng khách dùng luồng QR thuần để bỏ bước xem lại | Bị chặn cho tới khi có luồng suy ra snapshot ở A6 |

Tỷ giá ở đây là dữ liệu giả định `DEMO-FX-1`, không phải tỷ giá thị trường.

## Kết quả kiểm tra cuối cùng

| Nhóm | Kết quả |
| --- | --- |
| Unit frontend | 168/168 |
| Unit backend | 115/115 |
| Validators tiền và phân chia | 62/62 |
| Backend E2E, PostgreSQL schema riêng | 113/113 trên 17 tệp |
| Contract native | 53/53 |
| Typecheck toàn repo | Đạt |
| ESLint toàn repo | Đạt |
| cargo fmt --check | Đạt |
| WASM build qua Stellar CLI | Đạt |

Tổng 511 kiểm thử đạt, không có test bị bỏ qua trong các lượt chạy toàn bộ trên. Các E2E cố tình thử lỗi khôi phục receipt có log cảnh báo giữ nguyên dữ liệu chưa xác minh; suite vẫn đạt. Chưa chạy kiểm thử ví/PWA trên chain cho các chức năng mới vì giao diện và kích hoạt Testnet thuộc bước tiếp theo.

## Bản contract để kiểm tra

Build bằng `stellar contract build --package tourpay --locked`, Stellar CLI 30.0.1 và SDK 30.0.0; một tiến trình build mỗi lần.

- Tệp: `target/wasm32v1-none/release/tourpay.wasm` (artifact local, không đưa vào Git).
- Dung lượng: 47.484 byte.
- SHA-256: `a8e3632169538076d45148d9d4af1a41c46a667ca9aeb8e292b9a42ee4767e71`.
- Tên revision triển khai dự kiến: `m10-fx-usdc-v1`. Đây chưa phải địa chỉ contract đã triển khai.

CLI có cảnh báo đường dẫn Cargo chứa dấu cách nên hash build có thể không tái lập trên máy khác. Khi triển khai phải lấy hash của đúng artifact thực tế. Không bỏ qua kiểm tra của SDK để build.

## Phạm vi nghiệm thu này

A1 là gate nền tảng trong [kế hoạch đa tiền tệ](../superpowers/plans/2026-12-07-multicurrency.md), gồm Task A1–A4 và [phụ lục contract](../superpowers/plans/2026-12-07-order-fx-contract.md). Đây chưa phải bản người dùng thử toàn luồng trên điện thoại.

Chưa nối giao diện nhập VND/THB, Hồ sơ mới, báo cáo, suy ra snapshot từ QR hoặc FX hoàn ứng. Phần QR và hoàn ứng chỉ bật khi Task A6 xử lý đầy đủ danh tính liên kết và mở lại yêu cầu hoàn ứng. Nạp/rút mô phỏng, tài khoản fiat và ví dự trữ thuộc phần B, chưa triển khai ở gate này.

Sau nghiệm thu nền tảng mới chốt commit/chuyển gate A2 và đưa giao diện đã duyệt vào ứng dụng. Không nâng cấp tại chỗ các contract đang giữ tiền; bản ABI7 sẽ có địa chỉ triển khai mới khi đến bước kích hoạt.

## Cách chạy lại kiểm tra

Chạy trong checkout này, với Docker PostgreSQL của dự án đang hoạt động và `.env` local đã cấu hình. Các E2E tạo schema `tourpay_test_<uuid>` riêng rồi tự xóa, không reset dữ liệu đang dùng.

```powershell
$env:NODE_OPTIONS='--max-old-space-size=512'
npm.cmd run build:packages
npm.cmd run test --workspaces --if-present -- --maxWorkers=1
npm.cmd run test:e2e --workspace=@tourpay/be -- --maxWorkers=1
npm.cmd run typecheck
npm.cmd run lint
$env:CARGO_BUILD_JOBS='1'
$env:RUST_MIN_STACK='8388608'
cargo test -p tourpay -j 1 --offline
stellar contract build --package tourpay --locked
```

## Các quyết định và điểm còn theo dõi

Các quyết định trong quá trình thực hiện:

1. Mẫu UI dùng HTML/CSS riêng để chữ tiếng Việt và số tiền chính xác. Mẫu chỉ kiểm tra bố cục; không chứng minh nghiệp vụ chạy được.
2. Làm trong worktree riêng, giữ nguyên bản ứng dụng đang chạy. Kiểm tra mẫu tách khỏi kiểm tra ứng dụng; khi nối giao diện vẫn phải kiểm tra tương thích thật.
3. Các số trong UI0 là dữ liệu có sẵn, nút chỉ thao tác cục bộ. Giai đoạn A không chèn số dư fiat giả vào sản phẩm.
4. Policy, quote và binding có ràng buộc bất biến ở DB; thay tỷ giá bằng revision mới. Đổi chính sách không sửa báo giá/lịch sử cũ.
5. Chỉ hiển thị FX là VERIFIED khi có chấp nhận đúng hạn và intent thành công khớp bằng chứng. Có thể tạm hiển thị chưa xác minh trong lúc đối soát; ưu tiên không công nhận nhầm một bản nháp.
6. Không bật FX hoàn ứng/QR request trước A6 vì cần xử lý mở lại yêu cầu và sao chép snapshot đúng danh tính. Các luồng USDC cũ giữ nguyên.
7. Kiểm tra quote bằng PostgreSQL schema riêng và HTTP thật thay vì thêm unit test mô phỏng DB trùng cùng hành vi.

Các điểm nhỏ để xử lý tiếp:

- Retry FX vẫn dùng hash JSON theo thứ tự khóa như luồng cũ; client cần giữ nguyên action đã lưu. Chưa chuẩn hóa trường hợp tự đổi thứ tự khóa khi thử lại.
- UUID trong scope cần giữ dạng canonical do API trả về; chưa tự chuẩn hóa cách viết hoa của client tùy biến.
- Nếu cửa hàng đã merge tài khoản, nguồn mô phỏng đọc FX dùng ví cửa hàng có thể không còn hợp lệ; lúc đó báo chưa xác minh và giữ số USDC. Đổi sang ví người đang xem sẽ xử lý khi nối luồng A6.
- Nút đổi phương thức MoneyGram trong UI0 là minh họa; luồng chọn phương thức thật thuộc B7.

Hai lượt review độc lập đã kiểm tra nền tảng và phần contract/Order được bổ sung. Những lỗi quan trọng được tái hiện trước sửa và có kiểm tra hồi quy. Review chỉ đọc không thay thế kiểm thử hoặc nghiệm thu trên Testnet; chưa có tuyên bố triển khai/giao dịch ABI7 thật.

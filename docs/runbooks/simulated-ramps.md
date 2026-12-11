# Nạp USDC Testnet bằng tiền mô phỏng — B1

VND/THB là số dư PostgreSQL giả lập, không phải tiền thật hoặc token trong Varial. USDC chuyển giữa các ví là Circle USDC **Stellar Testnet**. B1 chỉ mở chiều nạp; rút và chi trả mô phỏng thuộc gate B2.

## Chuẩn bị

- Giữ Docker Desktop chạy, dùng đúng checkout đang triển khai.
- Ví người dùng đã đăng nhập TourPay và đã ký trustline Circle USDC Testnet.
- Ví dự trữ kỹ thuật hiện có, khác các ví người dùng. Chuẩn bị 20 USDC Testnet và XLM; không tạo khóa thay thế khi CLI không tìm thấy alias.
- `.env` trên host: `SIMULATED_RAMPS_ENABLED=true`, `SIMULATION_RESERVE_ADDRESS=<G...>`, `SIMULATION_RESERVE_CLI_ALIAS=<alias hiện có>`, `SIMULATION_JOURNAL_DIR=./.local/simulation-journal`. Cấu hình thêm `SIMULATION_DATABASE_ID` (UUID cố định cho môi trường), `SIMULATION_DATABASE_NAME=tourpay`, `SIMULATION_DATABASE_SCHEMA=public`, `SIMULATION_DATABASE_PORT=55432`. Mặc định trong `.env.example` là **false**.
- BE và CLI dùng chung journal trên host; Compose mount sang `/app/.local/simulation-journal`. Không mount thư mục CLI key vào container.
- Các bảng mới được thêm bằng migration; không xóa database hoặc volume.

## Cho phép sử dụng và cấp tiền mô phỏng một lần

Chạy tại thư mục checkout:

```powershell
npm.cmd run demo:ramps -- inspect
npm.cmd run demo:ramps -- initialize --execute
npm.cmd run demo:ramps -- allowlist add <địa-chỉ-ví-G...> --execute
npm.cmd run demo:ramps -- grant <địa-chỉ-ví-G...> --execute
```

Mỗi ví được cấp đúng một lần 500.000 VND và 1.000,00 THB. Lặp lệnh grant không cấp thêm. Không có endpoint công khai để grant/reset hoặc giả lập callback thành công.

## Tạo yêu cầu nạp

1. Đăng nhập bằng ví đã được cấp quyền. Mở **Ví cá nhân** hoặc **Hồ sơ** → **Nạp USDC Testnet**.
2. Nhập 125000 VND, hoặc 175.00 THB với tỷ giá DEMO-FX-1. Chọn Ngân hàng/MoneyGram mô phỏng.
3. Xem lại tiền gốc, tỷ giá, số USDC, làm tròn, thời hạn báo giá, kênh và ví nhận. Tạo yêu cầu trong 5 phút.
4. Yêu cầu chờ người vận hành. Tiền fiat được giữ, chưa ghi nợ; có thể hủy trước khi operator nhận xử lý. Tạo yêu cầu nạp không yêu cầu chữ ký chuyển tiền của người dùng.

## Chủ động chạy operator

```powershell
# Dry-run: không ký hoặc chuyển USDC
npm.cmd run demo:ramps -- run --once

# Xử lý một lượt bằng ví dự trữ đã cấu hình
npm.cmd run demo:ramps -- run --once --execute

# Chạy liên tục; Ctrl+C để dừng
npm.cmd run demo:ramps -- run --watch --execute
```

Không có worker chạy nền tự động trong Docker. Chỉ thêm `--execute` khi bạn sẵn sàng chuyển token Testnet. Một lượt nguồn dự trữ được xử lý tại một thời điểm; nếu không rõ kết quả thì đối soát cùng hash, không tạo envelope khác.

```powershell
npm.cmd run demo:ramps -- reconcile <rampId> --execute
npm.cmd run demo:ramps:audit
```

Nếu provider mô phỏng từ chối trước khi có envelope, operator có thể chạy `npm.cmd run demo:ramps -- scenario <rampId> REJECT_BEFORE_TRANSFER --execute`. Sau khi có lượt chuẩn bị/ký, lệnh này bị chặn và phải đối soát.

Trang chi tiết cũng có **Đối soát cùng giao dịch**, chỉ đọc chứng cứ và ghi kết quả; backend không ký hoặc gửi giao dịch dự trữ.

## Kiểm tra kết quả

Chỉ sau proof đúng source, destination, Circle issuer, số tiền, memo, envelope/hash và kết quả Stellar mới hiển thị hoàn tất. Với 125000 VND → 5 USDC, booked VND giảm 125000, held về 0; USDC ví nhận tăng 5. Phí XLM do reserve trả riêng. Hủy/thất bại có proof cuối giải phóng khoản giữ. Timeout/404 không tự được hiểu là thất bại hoặc cho phép trả lại lần nữa.

Kiểm tra thêm: worker tắt, pool không đủ, báo giá hết hạn, ví khác, refresh/mất mạng, hủy trước claim và bấm lại cùng yêu cầu. Mở trên 320/390/768/1440 px và PWA iPhone.

## Nhật ký và sự cố

`.local/simulation-journal` là dữ liệu riêng: có unsigned/signed XDR, các snapshot và chứng cứ. Không đưa vào Git hoặc API. Sao lưu độc lập cùng backup PostgreSQL. File stage đơn lẻ không chứng minh một hiệu ứng đã commit. Không xóa journal để bỏ lỗi, không tự xóa lock operator khi chưa kiểm tra tiến trình.

Audit B1 chỉ kiểm tra, không sửa dữ liệu đang dùng. Nếu journal mới hơn checkpoint SQL hoặc thiếu journal, dừng producer/worker và giữ nguyên dữ liệu. Quy trình replay toàn vòng vào **schema mới**, cùng rút/chi trả, được nghiệm thu trong B2/C; chưa được quảng bá B1 là một bản phục hồi toàn hệ thống.

Sau nghiệm thu B1 mới commit. Không chuyển sang Mainnet hoặc nhận tiền ngân hàng thật bằng luồng này.

## Bộ ví nghiệm thu hiện tại

Chủ dự án chọn ví dự trữ `GB7LONWWIM3CITS4IYHWO44FRMLQY2XHMSZYUVQP35XNGYB43AI57UHO`, alias `tourpay-simulation-reserve`, HD account 4 đã được chính chủ thêm bằng secure-store. Số dư ban đầu xác minh 40 USDC Circle Testnet; ba lượt nạp 5 làm pool còn 25 (phí XLM riêng). Không dùng account 0 `GBI72J…RD2D` để ký dự trữ. Không chuyển tự động từ ví kỹ thuật cũ.

## B2 — Rút từ ví cá nhân về tiền mô phỏng

Mở **Ví → Nạp/rút → Rút USDC**. Chọn VND hoặc THB, kênh ngân hàng/MoneyGram mô phỏng, nhập tối đa 20 USDC theo bước 0,01, xem báo giá rồi tạo yêu cầu. Ở trang chi tiết, kiểm tra ví dự trữ và ký bằng ví cá nhân. Phí mạng XLM do người rút trả; phí dịch vụ mô phỏng bằng 0. Không dùng tiền trong contract quỹ để rút trực tiếp.

- **Ngân hàng mô phỏng:** xác minh classic payment Circle USDC Testnet đúng hash/source/recipient/amount/memo rồi cộng VND/THB một lần. 4 USDC → 100000 VND theo DEMO-FX-1.
- **MoneyGram mô phỏng:** USDC về dự trữ trước; trạng thái CASH_READY hiển thị phiếu DEMO-MG-. Chính chủ bấm **Giả lập đã nhận tiền** mới cộng fiat. 3 USDC → 105,00 THB. Phiếu không có giá trị với MoneyGram thật.
- Rút không cần bật worker ký dự trữ. Backend tự đọc bằng chứng mỗi 10 giây, không tự ký/gửi USDC của người dùng. Nút Đối soát cũng không broadcast. Worker nạp vẫn do chủ máy chủ động chạy.
- Một yêu cầu rút chưa kết thúc mỗi người. Chưa có envelope có thể hủy ngay; đã chuẩn bị envelope thì CANCEL_REQUESTED giữ hash cho tới proof cuối. Timeout/404 chưa đủ chứng minh hủy. Late payment đúng envelope vẫn được ghi nhận một lần.
- Khi payout tạm lỗi, giữ PAYOUT_RETRY, chỉ tiếp tục bút toán fiat. Không chuyển USDC lại hoặc hoàn USDC tự động.

Kịch bản chỉ operator cục bộ được đổi, không có callback công khai báo thành công:

```powershell
npm.cmd run demo:ramps -- scenario <rampId> DELAY_PAYOUT --execute
npm.cmd run demo:ramps -- scenario <rampId> SUCCESS --execute
npm.cmd run demo:ramps -- reconcile <rampId> --execute
```

DELAY_PAYOUT giữ nguyên cho đến khi operator đổi SUCCESS. REJECT_BEFORE_TRANSFER chỉ hợp lệ khi chưa bắt đầu chuyển; với withdrawal đã chuẩn bị, yêu cầu hủy vẫn phải đối soát. Không xóa journal, không tạo operation mới để né trạng thái chưa rõ.

Nghiệm thu B2: ghi lại số dư đầu của đúng ví; BANK 4 USDC→100000 VND; MONEYGRAM 3→105THB, trước bấm nhận fiat chưa tăng, sau bấm tăng đúng một lần. Reload và đối soát không trả trùng; thử Cancel trong ví, hủy yêu cầu, mất mạng/quay lại Varial, thiếu USDC/XLM và iPhone/PWA. Không reset starter grant; so sánh cùng địa chỉ ví. Phục hồi toàn hệ thống vào schema mới là gate C, B2 chỉ phục hồi cùng operation bằng bằng chứng durable đã xác minh.

## Nghiệm thu toàn vòng và phục hồi (C)

Dùng [kịch bản C](../milestones/simulated-ramps-c.md) để đối chiếu pool P và khoản chi 105 THB. Thao tác sao lưu/diễn tập theo [runbook phục hồi](simulated-ramps-recovery.md); không chạy worker đồng thời với snapshot/restore.

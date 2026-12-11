# B1 — Sổ fiat mô phỏng và nạp USDC Testnet

Nhánh `codex/simulated-ramps-b1`, nền `master` sau khi gộp A2. Chủ dự án chọn dùng lại ba ví A2, ví cửa hàng và ví dự trữ GB7LON…UHO do chủ dự án chọn.

## Phạm vi

- Số dư VND/THB mô phỏng có booked/held/available riêng, grant một lần và quyền allowlist do CLI quản lý.
- Báo giá DEPOSIT khóa tiền gốc/tỷ giá/USDC; tối đa 5 USDC/lượt, 300 giây trước khi nhận yêu cầu.
- Giữ fiat và token dự trữ nguyên tử; một source attempt, một envelope/ramp; không gửi lại bằng giao dịch mới khi UNKNOWN.
- CLI reserve mặc định dry-run, `--execute` mới ký/gửi. Backend không giữ khóa reserve.
- Chỉ ghi nợ fiat sau chứng cứ classic USDC hợp lệ; journal độc lập trước hiệu ứng, fail closed khi checkpoint thiếu dữ liệu.
- Form nạp, lịch sử, chi tiết và tài khoản mô phỏng trong Ví cá nhân/Hồ sơ; responsive và kiểm tra phiên/đổi ví.

Rút, CASH_READY/chi trả fiat, replay toàn vòng và nghiệm thu pool quay về số dư ban đầu thuộc các gate tiếp theo. Audit B1 không sửa database tại chỗ. Không thay contract hoặc dữ liệu quỹ cũ trong B1.

## Nghiệm thu thủ công cần ghi lại

1. Cấp grant một lần cho ba ví và cửa hàng, chạy lại không tăng số dư mô phỏng.
2. Pool hiện tại 40 USDC ở ví GB7LON…UHO; ba ví lần lượt nạp 125000 VND → 5 USDC, pool còn 25. Ghi ba hash/ledger và đối chiếu số dư.
3. Tạo/hủy khi worker tắt; tiền giữ về 0. Refresh không tự gửi lại.
4. Pool không đủ/báo giá hết hạn/trustline thiếu: không tạo khoản giữ dang dở.
5. Chạy lại worker/đối soát cùng hash; không trừ fiat hoặc trả USDC hai lần.
6. Xem Ví/Hồ sơ/PWA: số dư mô phỏng không bị cộng vào USDC/XLM hoặc quỹ.

Chi tiết lệnh: [Hướng dẫn vận hành](../runbooks/simulated-ramps.md). Chủ dự án đã nghiệm thu các luồng dưới đây và yêu cầu commit B1.

## Cấu hình đã chuẩn bị để nghiệm thu

- Ví thành viên: GBI72J…RD2D, GDG42V…VK3X, GANZEP…T7CH; cửa hàng GDATYK…5RLFN.
- Mỗi ví đã được cấp đúng một lần 500000 VND + 100000 THB minor (1000,00 THB).
- Reserve GB7LON…UHO, alias tourpay-simulation-reserve, HD4, xác minh 40 USDC. Operator chưa chạy; chưa có operation/attempt nạp tại thời điểm triển khai.
- Docker journal probe qua; ba migration thêm mới đã áp dụng; giữ năm container. Dữ liệu cũ đối chiếu giữ nguyên: 16 users, 11 trips, 5 receipts, 4 advance records, 2 FX quotes, 2 bindings, 30 payment projections, 15 order projections.
- Đã tạo backup mã hóa trước triển khai, bao gồm đủ 5 hóa đơn; khóa backup nằm ngoài repository.

## Kết quả nghiệm thu của chủ dự án — 09/12/2026

- GANZEP…T7CH: hủy một yêu cầu trước chuyển; nạp 125000 VND → 5 USDC thành công, VND còn375000, held0. Hash `a8b4cd9853eb9c060509b8295beb3a9dca8fce2bd49647ffd0e2bdb0a9d7a8f0`.
- GBI72J…RD2D: nạp175 THB → 5 USDC thành công, THB còn825,00 và VND vẫn500000 vì đây là ví khác. Hash `590937d3a2abe53f07f44f493f4cfd3862602f56571b1574ecf19117e23d4f85`.
- Chủ dự án xác nhận tải lại/đối soát không trả USDC hoặc trừ fiat thêm; đã kiểm tra trên iPhone/PWA.
- Đối chiếu sổ tiền: hai khoản ghi nợ thuộc hai ví, không có khoản cấp bù VND hoặc reset số dư.
- Các trường hợp hết hạn/thiếu dự trữ/đồng thời/restore checkpoint được kiểm tự động; không ghi nhận nhầm là tất cả đã được chủ dự án thử trên mạng thật.
- Chỉ chốt gateB1. Chưa mở rút/chi trả mô phỏng hoặc chuyển sang gateB2 tự động.


B2 rút/chi trả đã được nghiệm thu ngày10/12/2026: [biên bản B2](simulated-ramps-b2.md). Phần B1 ở trên là ghi nhận lịch sử tại thời điểm triển khai.

## Gate C

[Phục hồi và nghiệm thu toàn vòng nạp → chi → rút](simulated-ramps-c.md). B1 ở trên được giữ làm biên bản lịch sử.

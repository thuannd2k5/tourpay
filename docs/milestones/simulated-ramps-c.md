# Gate C — nghiệm thu toàn vòng nạp, chi và rút mô phỏng

B1 (nạp) và B2 (rút) đã được chủ dự án nghiệm thu. Gate C bổ sung phục hồi bản sao DB cũ bằng nhật ký độc lập mới hơn và đối soát toàn vòng. Chủ dự án đã hoàn thành checklist dưới đây và xác nhận hoạt động đúng ngày 11/12/2026. Gate C đã được nghiệm thu.

## Chuẩn bị

Dùng lại ba ví A/B/C và ví cửa hàng đã được cấp quyền B1; cả bốn đã có trustline USDC Circle Testnet. Mỗi ví A/B/C cần ít nhất 125.000 VND mô phỏng và XLM cho phí. Dùng chuyến đi/quỹ ABI7 mới; không reset số dư hay cấp lại starter grant. Ghi số dư ban đầu từng ví, fiat và ví dự trữ là **P** (P ≥ 15 USDC). P không bắt buộc bằng 20.

Chạy CLI tại checkout đang triển khai để dùng đúng journal và cấu hình:

```powershell
cd "C:\Users\ASUS TUF\.codex\worktrees\fx-ramps-ui0\TourPay"
```

## Luồng chính trên máy tính và iPhone/PWA

1. Mỗi A/B/C nạp **125.000 VND → 5 USDC**. Với từng yêu cầu đã tạo, chạy `npm.cmd run demo:ramps -- run --once --execute` khi sẵn sàng; chờ thành công rồi tiếp tục ví kế tiếp. Không tự tạo yêu cầu mới khi hash còn chưa rõ. Dự trữ P−15; mỗi VND giảm 125.000, holds về 0.
2. Ba người góp **5 USDC/người** vào quỹ mới → 15.
3. Cửa hàng tạo đơn **105 THB → 3 USDC** với policy giả định hiện hành 35 THB/USDC. Quét QR, hai thành viên khác người tạo duyệt, ký thanh toán đúng một lần. Quỹ còn 12; cửa hàng tăng 3. Nếu thay policy phải dùng số quy đổi đã chốt thực tế, không ép kết quả 3.
4. Lập quyết toán, cả ba xác nhận; từng ví nhận **4 USDC**, quỹ 12→8→4→0 rồi ký đóng quỹ. Hai người xác nhận chưa đủ để nhận.
5. A/B/C mỗi ví rút **4 USDC → 100.000 VND** bằng Ngân hàng mô phỏng; không cần worker ký. Cửa hàng rút **3 USDC → 105 THB** bằng MoneyGram mô phỏng và bấm **Giả lập đã nhận tiền** sau khi USDC đã xác nhận.
6. Tải lại và đối soát lại các yêu cầu hoàn tất; thử Cancel một lượt ký trước gửi trong luồng riêng. Không nhân lần chuyển, không nhân fiat payout; không tạo yêu cầu mới để né hash chưa rõ.

## Kết quả đối chiếu

| Đối tượng | Chênh lệch USDC cả vòng | Chênh lệch fiat mô phỏng |
| --- | --- | --- |
| Mỗi ví A/B/C | 0 | −25.000 VND |
| Cửa hàng | 0 | +105 THB |
| Ví dự trữ | 0, trở về P | Không có tài khoản fiat người dùng |
| Quỹ mới | 0, đã đóng | Không có fiat |

Phí XLM đối chiếu riêng. Tổng double-entry theo từng loại tiền bằng 0; tất cả holds của vòng đã kết thúc bằng 0. Thiếu bước rút thì dự trữ chưa trở về P là bình thường. Lưu hash/ledger từ app để đối chiếu; không đưa signed XDR, journal, voucher, token đăng nhập hoặc archive vào Git/chat.

## Phục hồi và phạm vi bằng chứng

Xem [runbook phục hồi](../runbooks/simulated-ramps-recovery.md). Tự động dùng schema riêng/fake signer/RPC để thử checkpoint cũ, replay lặp, UNKNOWN rồi có proof, grant chưa commit và payout MoneyGram đã được chủ ví cho phép. Không tự ký ví người dùng hoặc tự chạy toàn vòng trên mạng thật. Proof công khai chỉ dành cho ramp đã xác minh, không thay proof góp quỹ/thanh toán/quyết toán Soroban hoặc nghiệm thu iPhone.

Nhánh bàn giao: `codex/simulated-ramps-c`. Chủ dự án tự quyết định gộp vào `master`.

## Trạng thái sẵn sàng trước nghiệm thu C — 11/12/2026

Đã kiểm tra chỉ đọc: dự trữ **35 USDC Testnet**, các ví được cấp quyền còn đủ ít nhất 125.000 VND mô phỏng. Nếu số dư không đổi trước khi test, dùng P=35: sau ba lần nạp pool20, sau ba lần rút4 pool32, cửa hàng rút3 thì pool35. Nếu phát sinh giao dịch khác, ghi lại P mới; không ép pool về35.

Diễn tập phục hồi backup cũ+journal mới đã chạy lặp thành công, 7 giao dịch xác minh và số liệu tài chính khớp; dữ liệu nguồn giữ nguyên. Bằng chứng [chỉ dành cho phục hồi ramp](../../infrastructure/stellar/demo-proofs/ramps-recovery-20261211.json); nghiệm thu toàn vòng và thiết bị thật được ghi riêng ở phần xác nhận dưới đây. Quyết định phạm vi/giới hạn: [review notes](simulated-ramps-c-review-notes.md).

## Kiểm tra kỹ thuật trước bàn giao — 11/12/2026

- FE194, BE152, validators62, PostgreSQL157, browser20: **585 ca qua**. Suite phục hồi PostgreSQL chạy lại6/6 sau khi triển khai.
- Typecheck, lint, production build và build Docker BE rồi FE đều qua; năm container đang chạy, BE/FE/PostgreSQL healthy.
- HTTPS trang chủ, tài khoản mô phỏng, manifest PWA và health đều200; API bảo vệ yêu cầu đăng nhập (401), CORS đúng origin.
- Audit trong BE mới:4 ví được cấp quyền,63 journal commit,0 stage/temporary file. Số liệu nguồn đối chiếu giữ nguyên sau diễn tập và triển khai.
- Tại thời điểm bàn giao kỹ thuật, Gate C chờ nghiệm thu thủ công; chủ dự án đã xác nhận hoàn tất ở phần dưới.

## Lỗi phát hiện trong nghiệm thu C

Lỗi ký tạo quỹ do phí tài nguyên tăng giữa chuẩn bị và gửi đã được sửa và triển khai: [nguyên nhân, mức dự phòng và kiểm thử](create-fund-fee-drift.md). Dùng lại chính chuyến đi, kiểm tra trạng thái lượt ký cũ rồi ký lại; không nạp lại USDC.

## Xác nhận nghiệm thu của chủ dự án — 11/12/2026

Chủ dự án xác nhận đã hoàn thành checklist toàn vòng trên máy tính và iPhone/PWA và thấy hoạt động đúng: ba ví nạp5 USDC/người, góp quỹ15, trả đơn105 THB→3 USDC, quyết toán4 USDC/người rồi đóng quỹ, ba người rút4 USDC→100.000 VND/người, cửa hàng rút3 USDC→105 THB qua MoneyGram mô phỏng và xác nhận nhận tiền. Kịch bản đối chiếu dùng P=35 USDC; kết thúc vòng trở về P khi không có giao dịch khác.

Xác nhận này bao gồm bước tạo quỹ sau khi sửa lỗi dự phòng phí. Không thêm hoặc suy đoán hash/ledger chưa được thu thập cho vòng nghiệm thu. Public recovery subset giữ `RAMPS_ONLY`/`manualAcceptance:false` vì đó là bằng chứng diễn tập riêng, không phải chứng nhận giao dịch của vòng thủ công. Không cần lặp lại toàn bộ checklist để chốt mốc này.

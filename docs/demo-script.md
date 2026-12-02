# Kịch bản demo TourPay

Chỉ Stellar Testnet, DEMOUSD. Dùng link HTTPS đang chạy do người vận hành cung cấp; link tạm đổi khi tạo tunnel mới. Safari/PWA dùng nút kết nối iPhone/WalletConnect; extension dùng nút Varial/Freighter. Trình duyệt và ứng dụng ví cùng hiển thị số dư của tài khoản đang kết nối, không phải một bên người gửi và một bên cửa hàng.

## Tuyến chính, bốn người

1. Chuẩn bị bốn ví A/B/C/D và ví cửa hàng E có XLM Testnet, trustline đúng DEMOUSD/issuer. Người vận hành cấp token bằng `npm run demo:seed -- G_PUBLIC_ADDRESS`, không lấy seed của người dùng. Mỗi ví người dùng tự ký.
2. A tạo chuyến đi mới, mời B/C/D. Từng người đăng nhập TourPay bằng đúng ví và ký tham gia; chuyến đi không xuất hiện bên trong Varial như một ứng dụng quản lý chuyến đi.
3. A kích hoạt và khóa danh sách. Mỗi người góp 100: quỹ 400. Hai người khác người tạo duyệt từng yêu cầu.
4. Tạo khoản khách sạn 120, chọn cả bốn người chia đều 30. Hai người duyệt, một thành viên ký thanh toán: quỹ 280.
5. C đã ứng 40 ngoài quỹ: tải chứng từ thử JPEG/PNG/PDF ≤10 MB, khai khoản ứng và yêu cầu hoàn 40 cho chính C, chia chi phí 10/người. Duyệt và thực hiện: quỹ 240. Tiền 40 về C; phần chia là trách nhiệm chi phí, không phải bốn lần chuyển 10.
6. E tạo đơn QR 40 với mã mới còn hạn, đã có trustline. A quét camera hoặc tải ảnh QR, chọn bốn người chia đều. Hai người duyệt, ký trả trước hạn: quỹ 200; E tăng 40; đơn không trả lần hai.
7. Kiểm tra báo cáo: tổng góp 400, tổng chi phí 200, mỗi người chịu 50; không đếm hoàn ứng thành một chi phí thứ hai.
8. A lập quyết toán, cả bốn ký xác nhận. Khi còn 3/4 không ai nhận được. Từng ví tự ký nhận 50: 200→150→100→50→0; ví đã nhận không nhận lại. Ký đóng quỹ, tải lại, đối chiếu trạng thái và lịch sử.

## Tuyến phụ riêng

- Bài ba người: góp 10/100/100, chi 150 chia đều. Ròng −40/+50/+50; sau khi mọi người xác nhận, người nợ nộp 40 rồi hai người nhận 50. Không trộn với số của tuyến chính.
- Từ chối chữ ký một lần; tải lại không làm đổi tiền. Tạo/sửa yêu cầu thì các lượt duyệt gắn phiên bản mới. Hủy/từ chối/hết hạn giải phóng tiền giữ, không xóa lịch sử on-chain.
- Tạo một QR số nhỏ, thử trả trùng; đối chiếu cửa hàng chỉ nhận một lần. Mạng mất hoặc kết quả chưa rõ: tra hash và dùng yêu cầu đang mở, không lập một khoản mới để “thử lại”.
- Nếu đóng hộp ký bằng cách chạm vùng trống trong Varial v1.31.30: dừng chờ trên web, mở lại Varial/chọn đúng tài khoản, Cancel các yêu cầu cũ rồi tiếp tục. Đây là nhánh phục hồi thực tế của ví, không phải thao tác cần cho mỗi thanh toán bình thường. Xem [mobile checklist](runbooks/mobile-checklist.md).

## Demo vận hành tự động

`npm run demo:prove:m9 -- TEN_LAN_CHAY` chạy bằng bốn ví **vận hành riêng của máy này**, tạo hai quỹ và đơn riêng, lưu public proof trong `infrastructure/stellar/demo-proofs/`. Tên gồm chữ thường/số/`-`/`_`, tối đa 24 ký tự. Chạy lại cùng tên đối chiếu journal/hash cũ; không đổi tên để né một giao dịch còn chưa rõ. Máy khác phải tạo môi trường/khóa vận hành riêng theo runbook Testnet, không sao chép khóa của máy này.

Bằng chứng đã chạy: `m9-20261202-a`, quỹ chính `12470818363045724803`, quỹ nợ `13623739867652571779`, đơn `BKK-M9-20261202-A`. Đây là quỹ đã đóng để đối chiếu, không dùng góp/chi thêm. Proof chứa hash công khai và kết quả SAC; không chứa private key hay session cookie. Lần tự động dùng bốn người ở cả tuyến phụ (10/100/100/100, chi 200): −40/+50/+50/+50, cùng quy tắc nộp bù trước hoàn.

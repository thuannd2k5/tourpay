# USDC Circle trên Stellar Testnet

Tài sản hoạt động mới là USDC Testnet của Circle, không phải DEMOUSD được đổi tên. Chỉ dùng Testnet, không có giá trị tiền thật.

- Asset: `USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`
- SAC: `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`
- Quỹ ABI6 mới: `CABPTMAMJVVI2367WRHCGOA76MKCOC24VXYTWKTBNN6G23RTZRUBFV56`
- Deploy transaction: `77c832efd820948ae605156f7f1ccc133ecb2ed6922953b21e714971964ff9f5`
- Wasm giữ nguyên `71c1be72280ca1881d2c30cf26e33606f1fdff3bd09cb1dab3588cde983fb084`.

## Chuẩn bị ví

1. Có thể dùng lại ví Varial/Freighter đang có; chọn Stellar Testnet và giữ XLM cho phí mạng.
2. Mở https://app.tourpay.xyz, kết nối/đăng nhập đúng ví, bấm **Cho phép nhận USDC** và tự ký trong ví. DEMOUSD trustline cũ không thay thế USDC trustline.
3. Mở https://faucet.circle.com/, chọn **USDC → Stellar Testnet**, điền địa chỉ công khai `G…` của chính ví rồi gửi yêu cầu. CAPTCHA nếu có do người dùng thực hiện. Không đưa seed phrase/private key cho bất kỳ ai.
4. Faucet hiện công bố 20 USDC/địa chỉ/mạng mỗi 2 giờ. Quay lại TourPay làm mới số dư. Mỗi ví góp quỹ cần USDC riêng; ví cửa hàng chỉ cần trustline và XLM để ký tạo đơn, không cần nạp USDC trước khi nhận.
5. Tạo chuyến đi mới để dùng USDC. Chuyến đi/quỹ cũ vẫn là DEMOUSD với lịch sử cũ; không có chuyển đổi hay quy đổi tự động.

## Lượt test nhỏ

- A/B/C mỗi người góp 5 → quỹ 15 USDC.
- D ký cho phép nhận USDC; tạo đơn 3 USDC; A tạo yêu cầu QR, B/C duyệt, thành viên ký thanh toán → quỹ 12, D tăng 3 đúng một lần.
- Thử Cancel một lượt ký rồi tải lại: không chuyển thêm tiền.
- Quyết toán chia đều khoản chi 3: A/B/C mỗi người nhận 4. Cả ba xác nhận trước khi nhận; quỹ 12 → 8 → 4 → 0 rồi đóng.
- Mở chuyến đi DEMOUSD cũ, đối chiếu đơn vị/số dư/lịch sử, không hiển thị các số đó thành USDC.

## Thiết lập và vận hành

`npm run usdc:configure` kiểm tra RPC Testnet, issuer/SAC, executable và metadata; lưu cấu hình DEMOUSD legacy và candidate USDC. Chưa chuyển active asset ở bước này. Hai ví CLI nội bộ có sẵn của dự án (distributor và cửa hàng demo mặc định) được ký thêm trustline USDC bằng chính danh tính CLI đã lưu, để nút gửi thử đến cửa hàng mặc định tiếp tục dùng được. Script không ký thay ví người dùng, không phát hành hoặc cấp USDC.

`npm run demo:deploy:funds -- --revision m7-settlements-usdc-v1 --asset USDC --activate` triển khai instance mới với token USDC, xác minh ABI/token/receipt rồi ghi active public config. Có thể chạy bằng `node node_modules/tsx/dist/cli.mjs infrastructure/stellar/deploy-funds.ts --revision m7-settlements-usdc-v1 --asset USDC --activate` nếu PowerShell/npm không chuyển tiếp tham số đúng. Hợp đồng/bằng chứng cũ không bị ghi đè. Cập nhật local public pins `TOURPAY_CONTRACT_ID` và `STELLAR_ASSET_SAC_ID` trước build/restart BE; không đổi private secrets.

`demo:seed` cũ từ chối cấp giả USDC và hướng sang Circle Faucet. `demo:setup` cũ không chạy phát hành DEMOUSD trên active USDC config. Các proof runner cần số dư thật của tài sản đang chọn; mẫu góp 100/người của proof cũ không phù hợp ngay với faucet 20 USDC.

Sau cập nhật: `docker compose --profile app build be fe`, rồi `docker compose --profile app up -d --no-deps be fe`. Giữ PostgreSQL, object storage và tunnel. Không chạy `down -v`.

Nguồn: [Circle token addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses), [Circle Faucet](https://faucet.circle.com/), [Stellar SAC](https://developers.stellar.org/docs/tokens/stellar-asset-contract).

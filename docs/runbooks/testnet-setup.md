# Môi trường DEMOUSD Testnet

Chạy lệnh tại thư mục gốc TourPay. Cần Stellar CLI 30.0.1, Node/npm của dự án và kết nối Testnet. Không cần private key người dùng.

```powershell
npm run demo:setup
```

Setup tạo issuer, distributor và 5 ví An/Linh/Minh/Vy/cửa hàng bằng Stellar CLI. Identity/key được CLI giữ ngoài repo tại `~/.tourpay/stellar-testnet` (có thể đổi bằng `TOURPAY_STELLAR_CONFIG_DIR`); không đưa thư mục đó vào Git hoặc gửi cho người khác. BE không đọc các key này. Script operator là công cụ vận hành riêng.

Tài sản classic DEMOUSD có 7 chữ số thập phân, issuer riêng, SAC built-in của chính tài sản này. Script cấp XLM thử, trustline, phát hành 10.000 DEMOUSD vào distributor; mỗi thành viên ban đầu 1.000, cửa hàng 100. Số dư sẽ thay đổi khi demo giao dịch; **chạy lại setup không bù lại số đã chi**.

`infrastructure/stellar/demo-public-config.json` chỉ chứa dữ liệu công khai: network, asset, issuer, SAC, tên identity, địa chỉ và hash thao tác đã xác nhận. File `.example.json` mô tả cấu trúc, không phải cấu hình đã deploy. SAC ID được tính từ issuer/asset/network và kiểm tra executable built-in trên mạng. Contract TourPay quản lý quỹ chưa deploy ở mốc này.

Script lưu journal giao dịch tại `~/.tourpay/stellar-testnet/tourpay-journal`, cùng thư mục CLI ngoài repo, để các checkout dùng chung keystore dùng chung receipt. Journal gồm signed XDR/hash để tra đúng giao dịch khi mất phản hồi; không chứa seed/private key. Journal pilot cũ trong `.local/testnet-journal` được nhập tự động khi đang giữ lock. Không xóa journal khi thao tác chưa rõ kết quả. Setup/seed giữ exclusive lock chung `tourpay-operator.lock`, đọc cấu hình dưới lock và ghi JSON nguyên tử. Chạy operator tuần tự; nếu lock còn sau crash, kiểm tra process/PID và kết quả giao dịch trước khi xử lý lock cũ, không tự xóa lock của tiến trình đang chạy.

## Cấp DEMOUSD vào ví người dùng

1. Người dùng tạo ví riêng bằng [Varial](https://chromewebstore.google.com/detail/varial-wallet/bcacfldlkkdogcmkkibnjlakofdplcbk), chọn Testnet. Giữ private key/seed trong ví.
2. Cấp XLM Testnet nếu ví chưa tồn tại bằng [Friendbot chính thức](https://friendbot.stellar.org/) hoặc chức năng cấp test XLM trong ví.
3. Mở app, kết nối và ký “Cho phép nhận DEMOUSD”; chờ `SUCCESS`.
4. Operator chạy lệnh dưới với **địa chỉ công khai** của người dùng, rồi người dùng làm mới số dư:

```powershell
npm run demo:seed -- G_PUBLIC_ADDRESS
```

Mỗi địa chỉ nhận 1.000 DEMOUSD một lần trong môi trường đó. Chạy lại tra cùng hash, không tự cấp lặp. Bản đầu không có faucet công khai từ API.

## Máy mới, mất trạng thái hoặc Testnet reset

Không chép secret từ máy cũ. Nếu thiếu identity tương ứng, kiểm tra lại config directory; không tự tạo lại key mang địa chỉ khác rồi dùng tiếp dữ liệu cũ. Muốn môi trường mới, dùng chế độ tường minh:

```powershell
npm run demo:setup:new
```

Script `demo:setup:new` truyền `--new-environment` trực tiếp vào chương trình, tránh wrapper npm/PowerShell bỏ mất flag. Chế độ này sinh tên identity/environment mới, cập nhật public config sang asset mới, giữ các identity cũ. Sao lưu public config nếu cần đối chiếu lịch sử cũ trước lệnh này. Sau Testnet reset, script kiểm tra receipt cũ, gồm môi trường setup đang dở, và SAC/trustline/metadata trước khi hoàn tất; dừng nếu không còn bằng chứng thay vì lặng lẽ coi receipt cũ là lần cấp mới. App đọc cấu hình từ BE; làm mới trang, thêm trustline mới và seed lại cho môi trường mới. Không trộn hash cũ với kết quả mới.

Nếu journal đã quá hạn mà chưa xác định kết quả, script dừng để kiểm tra hash; không tự tạo giao dịch khác nhằm né trạng thái chưa rõ. Tra [Stellar Expert Testnet](https://stellar.expert/explorer/testnet) và RPC trước khi sửa journal.

## Cấu hình đã kiểm chứng trên máy phát triển

- Environment `16b4bdfe`, mạng Testnet.
- Issuer `GBARAAIZEJG2CVJUNTQVZBZT7X3RFX2SGPTABY35YWQNRHAXL7TUNZ5M`.
- SAC `CCQLO5SXR2P6M7TJD36P6RRHQB7DRATE7UL2LKKFIJM3K45NOVFQD2E5`.
- Cửa hàng `GAKEY7JIZWKIFGHFBTZDCJQHLS2XY7KXZBOGUKDHN2LQNNZ2JJENXJKF`.
- Các ví khác và hash cấp tài sản xem public config. Đây là tài sản demo riêng, không phải USDC thật và không có quy đổi ngân hàng/MoneyGram.

Nguồn kỹ thuật: [Stellar Asset Contract](https://developers.stellar.org/docs/tokens/stellar-asset-contract), [SDK ví Stellar](https://github.com/stellar/freighter-developer-docs).

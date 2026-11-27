# Mốc 2 — Ví và giao dịch Stellar Testnet

**Trạng thái:** Đã triển khai và kiểm chứng luồng desktop/Testnet của TP04–TP06; **người dùng đã thử chuyển tiền thành công, đang chờ nghiệm thu mốc**. Ký mobile và đối chiếu đầy đủ màn hình ví Figma còn mở; TP04 chưa đóng đầy đủ hai phần này. Chưa bắt đầu Mốc 3. Cập nhật 28/11/2026.

Mốc 1 đã được chủ dự án nghiệm thu trong chat. Mốc này thực hiện trên nhánh `codex/moc-2-wallet-testnet`, ngay trong thư mục TourPay.

## Đã triển khai

| Phần | Thay đổi |
| --- | --- |
| Kết nối ví | Adapter Varial/Freighter desktop; connect/address/network/disconnect/sign transaction/sign message; chặn sai mạng và ký từ context ví cũ |
| Giao diện | Trang ví responsive, số dư thật, thêm trustline, gửi thử 1 DEMOUSD tới cửa hàng, tra hash/trạng thái. Trang kiểm tra nền tảng chuyển sang `/dev/health` |
| Tài sản Testnet | Issuer/distributor riêng, 4 ví thành viên + 1 cửa hàng, classic DEMOUSD và SAC built-in; cấp token bằng CLI ngoài BE |
| Intent giao dịch | UUID idempotency + capability riêng, lưu unsigned XDR/hash/thời hạn trước khi gửi; chỉ nhận chữ ký đúng source và body đúng intent |
| Chống gửi trùng | Unique một intent đang mở/ví/mạng; DB claim broadcast; retry chỉ cùng signed envelope/hash; không tạo khoản mới khi mất kết quả |
| Phục hồi | Lưu signed XDR cùng claim để phục hồi khi crash trước send; retry cùng hash sau 15 giây trong hạn; worker dùng DB lock và batch đọc từ PostgreSQL |
| Trạng thái | Thành công/thất bại dựa trên RPC; hết hạn sau gửi chỉ đóng nếu lịch sử ledger bao phủ đầy đủ và chứng minh không ghi nhận. Thiếu lịch sử giữ trạng thái chưa rõ |
| Lưu FE | Dữ liệu khôi phục theo network/ví trong localStorage, giữ qua đóng tab; xóa signed XDR local sau khi BE đã nhận. Không tự mở lại ví khi chỉ tra trạng thái |
| Vận hành | Setup/seed dùng file lock chung trong thư mục CLI, ghi config/journal nguyên tử, kiểm tra receipt của môi trường đang dở dang và không tự thay key cũ |

BE không đọc key của issuer/distributor hoặc người dùng. Công cụ operator chạy riêng bằng Stellar CLI. Contract TourPay vẫn chỉ là scaffold, chưa giữ tiền nhóm; không đồng nhất SAC token với contract nghiệp vụ TourPay.

## Bằng chứng kiểm chứng

| Kiểm tra | Kết quả |
| --- | --- |
| `npm test` | 84/84: FE 20; BE 29; validators 35 |
| `npm run test:e2e --workspace=@tourpay/be` | 16/16 PostgreSQL thật: nền tảng 4 và intent 12; schema test riêng, không reset dữ liệu app |
| `npm run lint`, `npm run typecheck`, `npm run build` | Đạt sau bản sửa recovery và context ví |
| Browser Edge tự động | Bố cục 390/1440 px không tràn ngang; báo thiếu extension; kiểm tra FE → API → DB; không có page error. Browser này không thay bằng chứng ký extension |
| Setup lặp | Dùng lại issuer/SAC/tài sản, xác minh symbol DEMOUSD/decimals 7 và executable SAC; không phát hành/cấp lại token đã ghi nhận |
| Seed ví người dùng lặp | Cùng hash cấp token; không cộng thêm 1.000 DEMOUSD lần nữa |

**Chuyển qua API bằng operator CLI:** [giao dịch SAC 1 DEMOUSD](https://stellar.expert/explorer/testnet/tx/f5ce40fa910bc9cf8a03e18bc1c559128324e29161b0003671769d836d219bc8), `SUCCESS`. An từ 1.000 → 999, cửa hàng từ 100 → 101 DEMOUSD. Chữ ký từ identity operator ngoài BE; không gọi đây là thử extension của người dùng.

**Trustline qua tiện ích ví của người dùng:** [626aec3b…e2601](https://stellar.expert/explorer/testnet/tx/626aec3b84d34fba7d335941da0b740c805ae6df42096e98e88ddd98c08e2601), `successful=true`, ledger 5955027. Source đúng `GANZEPNT2YE6SOA4KXHWQX5LIEOBORNK3HCEYFPRM5K7JU6TPJEET7CH`; đọc lại tài khoản có trustline.

**Cấp 1.000 DEMOUSD vào ví người dùng:** [bc712af7…018e](https://stellar.expert/explorer/testnet/tx/bc712af778646333503da560a41567fb34a75bc1410f6718084f3bac05aa018e). Số dư xác nhận sau cấp là `1000.0000000`. Ví người dùng tự giữ key.

**Chuyển qua tiện ích ví người dùng:** [54a653a8…946ad](https://stellar.expert/explorer/testnet/tx/54a653a8cc0eccafc2acf5c0937ac3147212ad63d4081576fa439d37657946ad), `successful=true`, ledger 5955193. Đã giải mã envelope: gọi đúng SAC ở trên, hàm `transfer`, source đúng ví người dùng, recipient đúng cửa hàng, amount `10000000` đơn vị nguyên (= 1 DEMOUSD). Đọc Horizon lại: ví người dùng `999.0000000`, cửa hàng `102.0000000` (101 sau lần thử CLI + 1 lần thử người dùng). Người dùng xác nhận app báo thành công và còn 999.

Người dùng báo một lần “Failed to fetch” khi đọc số dư, trong khi trustline đã thành công. Kiểm tra sau đó API/DB và số dư đều đọc được. Log dev có các lần reload BE khi build shared packages; chưa có trace trình duyệt để khẳng định nguyên nhân duy nhất. UI đã bổ sung retry đọc số dư, lỗi tiếng Việt và nút Làm mới đọc lại cả config/số dư/trạng thái. Không ký lại trustline đã thành công.

## Cách chạy thử

Tại thư mục gốc, nếu chưa chạy:

```powershell
docker compose up -d --wait postgres
npm run db:migrate
npm run build:packages
# Terminal 1
npm run dev:be
# Terminal 2
npm run dev:fe
```

1. Mở `http://localhost:3000` bằng trình duyệt có Varial/Freighter. Chọn Testnet trong ví, kết nối đúng tài khoản.
2. Ví mới: cấp XLM thử và ký “Cho phép nhận DEMOUSD”. Chờ thành công rồi operator cấp token theo [runbook](../runbooks/testnet-setup.md). Ví người dùng nêu trên đã hoàn tất bước này.
3. Bấm **Làm mới**, kiểm tra 1.000 DEMOUSD và địa chỉ nhận của cửa hàng.
4. Bấm **Ký và gửi 1 DEMOUSD**, kiểm tra Testnet/source/amount/recipient trong ví rồi xác nhận. Chờ `Giao dịch thành công`, mở explorer bằng link trong app. Ví còn 999; cửa hàng tăng thêm 1.
5. Thử từ chối một lần ký: không có giao dịch chi mới; có thể tiếp tục cùng intent hoặc tra hết hạn. Đổi ví/mạng giữa lúc mở form: màn hình ví cũ phải bị bỏ, không submit chữ ký từ context cũ.
6. Nếu chờ mạng hoặc mất kết nối: bấm **Kiểm tra trạng thái giao dịch**, tải lại/kết nối lại cùng ví nếu cần; không tạo khoản chuyển khác để thay thế giao dịch chưa rõ.

Gửi lại kết quả và link/hash hoặc nội dung lỗi. Chỉ qua Mốc 3 sau khi người dùng xác nhận chạy tốt và yêu cầu chuyển mốc.

## Những phần chưa được đóng

- Chuyển SAC và trustline qua tiện ích desktop đã có bằng chứng thật phía trên; vẫn chờ người dùng nghiệm thu toàn bộ mốc và quyết định xử lý các mục mở dưới đây.
- **Ký mobile thật chưa hỗ trợ/chưa kiểm chứng.** Responsive không chứng minh ký trên thiết bị mobile. TP04 còn mở mục này; interface kế hoạch cho phép extension trước và yêu cầu có bằng chứng mobile trước TP19. Cần xử lý/xác nhận rõ điểm này trước khi coi TP04 hoàn tất đầy đủ.
- **Figma wallet frame chưa đối chiếu đủ.** Chỉ có foundations từ file đã chọn, MCP hết quota trước khi lấy frame ví. Không khẳng định trang ví khớp hoàn toàn thiết kế.
- Session authentication thuộc TP07; API hiện chỉ dành cho dev local. Chưa có góp quỹ/duyệt chi/quyết toán/QR đơn hàng/PWA cài đặt. Chưa kiểm chứng lại Docker app ở Mốc 2; đường chạy Node là đường nghiệm thu hiện tại.
- Khi mất cả localStorage/capability, worker BE vẫn đối soát nhưng FE chưa có đường khôi phục theo phiên đăng nhập. Không xóa dữ liệu trình duyệt lúc giao dịch chưa rõ; TP07 cần bổ sung quyền truy xuất theo chủ intent.

Chi tiết kỹ thuật: [wallet integration](../wallet-integration.md), [runbook Testnet](../runbooks/testnet-setup.md). Biên bản này ghi những gì đã kiểm chứng, không thay việc người dùng nghiệm thu.

# Mốc 2 — Ví và giao dịch Stellar Testnet

**Trạng thái:** Đã triển khai và kiểm chứng luồng desktop/Testnet của TP04–TP06, gồm ký trustline/chuyển SAC bằng ví iPhone qua WalletConnect trên Chrome máy tính và chuyển SAC từ Safari trên chính iPhone. Người dùng xác nhận thử từ chối ký và tải lại Safari đều hoạt động đúng; đã đối chiếu thêm lần chuyển chủ động để giải thích số dư 995. **Kiểm thử chức năng đã đạt; đã đối chiếu/chỉnh màn ví theo Figma, chờ chủ dự án xem bản trình bày cập nhật và nghiệm thu toàn bộ mốc.** Chưa bắt đầu Mốc 3. Cập nhật 28/11/2026.

Chủ dự án đã yêu cầu bắt đầu Mốc 3 ngày 28/11/2026 sau khi thử chức năng và đối chiếu Figma; Mốc 2 được nghiệm thu theo yêu cầu chuyển mốc đó. Checkpoint cuối: `f873ef3`. Mốc này thực hiện trên nhánh `codex/moc-2-wallet-testnet`, ngay trong thư mục TourPay. Trạng thái tiếp theo nằm ở [Mốc 3](03-trips-funds.md).

## Đã triển khai

| Phần | Thay đổi |
| --- | --- |
| Kết nối ví | Adapter Varial/Freighter desktop và WalletConnect iPhone; connect/address/network/disconnect/sign transaction/sign message; chặn sai mạng và ký từ context ví cũ |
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
| `npm test` sau bổ sung mobile | 107/107: FE 43; BE 29; validators 35; log chạy trước vòng chỉnh trình bày |
| Kiểm tra sau đối chiếu Figma | FE 43/43; lint toàn repo và build production FE đạt; browser 320/390/700/1440 không tràn ngang, QR/cancel/health đạt. [Ảnh và biên bản chi tiết](../design/02-wallet-figma-review.md) |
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

### Tiến độ ký bằng ví iPhone

Ngày 28/11/2026, người dùng đã ký thêm trustline từ Varial iPhone qua WalletConnect trên trang HTTPS mở bằng Chrome máy tính. [Giao dịch 5475147e…1418d](https://stellar.expert/explorer/testnet/tx/5475147e2e940e96a32bb1fc36cf8cf87b1b3c4671faaab770784d08bea1418d) thành công tại ledger 5962364; kiểm tra envelope có một operation `changeTrust` đúng DEMOUSD/issuer và source `GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D`. Intent BE cũng `SUCCESS`; ảnh người dùng gửi hiển thị giao dịch thành công và tài sản trong ví điện thoại.

Operator đã cấp 1.000 DEMOUSD bằng [giao dịch 4d5adc76…f326](https://stellar.expert/explorer/testnet/tx/4d5adc7699dd8534263b06145b1c16e4a3ab110ee862d97af399cd481cd8f326), ledger 5962403. Kiểm tra envelope payment đúng người nhận/tài sản/số tiền; API qua URL HTTPS trả `trustline=true`, `demoUsdBalance=1000.0000000`.

Người dùng báo nút chờ lâu; ảnh cuối cùng đã hiện trạng thái thành công, không còn dòng “Đang xử lý”. Nút gửi 1 DEMOUSD bị khóa tại số dư 0 trước lúc cấp token. Chưa tái hiện trạng thái chờ kéo dài sau khi giao dịch đã thành công.

**Chuyển SAC qua ví iPhone:** hai giao dịch riêng [366c275e…0e3fe](https://stellar.expert/explorer/testnet/tx/366c275eb8a319bd680f7e87c66eabf994b37d6e3f7f8e584cfc1667baf0e3fe), ledger 5962423, và [da9eef18…992e1](https://stellar.expert/explorer/testnet/tx/da9eef18a91c3ff1723608135e1769cf9da3864ff7d16be9eaee1fbe3a0992e1), ledger 5962426, đều thành công. Mỗi envelope có một operation gọi đúng SAC `transfer` từ ví GBI72…RD2D tới cửa hàng GAKEY…XJKF, amount `10000000` (=1 DEMOUSD). Hai intent/clientRequestId/hash khác nhau, BE đều `SUCCESS`. Số dư Horizon ví iPhone `998.0000000`, cửa hàng `105.0000000` tại lần kiểm tra; cửa hàng đã có các khoản tiền trước đó. Trang TourPay và Varial đều hiển thị ví gửi nên cùng là 998; chưa có giao diện số dư cửa hàng riêng trong màn hình này. Không suy diễn hai giao dịch riêng là retry trùng của một intent. Chưa có bằng chứng thử Safari/PWA.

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

### Kiểm tra thủ công với iPhone

Thực hiện tuần tự từ số dư đã xác nhận 998 DEMOUSD:

1. **Safari trên iPhone — đã đạt:** người dùng xác nhận đã chuyển thành công sau khi chụp QR từ Safari và dùng Varial quét ảnh. Lần xác minh sau báo cáo ghi nhận thêm hai intent chuyển SAC thành công, hash `4e79627f62b3f2dbe709aa14bb5496f6109f5f9f21c87becb87f293b40775f57` và `60abd1f8b93b9fc0e15f171789d78dc037b781e50dc4f95a0fc714dbadd51b6c`. Đã giải mã giao dịch mới nhất: đúng SAC, hàm transfer, source/recipient và 1 DEMOUSD; Horizon SUCCESS ledger 5962582, BE SUCCESS. Số dư hiện tại 996 sau các lần thử bổ sung, không phải lỗi đồng bộ. Báo cáo Safari do người dùng xác nhận; blockchain không tự xác định được trình duyệt. Phiên bản iOS/Varial chưa ghi nhận.
2. **Từ chối ký — đạt theo xác nhận người dùng:** người dùng xác nhận bài thử hoạt động chính xác: thông báo từ chối, số dư giữ nguyên trong bài thử và không có giao dịch chuyển tiền thành công mới do từ chối. Intent còn chờ ký để phục hồi/hết hạn là hợp lệ. Đã làm rõ lần gửi riêng bên dưới.
3. **Tải lại/phục hồi — đạt theo xác nhận người dùng:** người dùng xác nhận bài thử hoạt động chính xác: số dư giữ nguyên trong bài thử, không tự gửi hoặc tự mở ký mới. Đã làm rõ lần gửi riêng bên dưới.

Kiểm tra sau báo cáo thấy số dư 995 và có thêm giao dịch [9fdb6e23…5ca4e](https://stellar.expert/explorer/testnet/tx/9fdb6e23e2e119e28778a8b7126f6c5824bf27ee61b62cde2cc46a004335ca4e), SUCCESS ledger 5962674, đúng SAC/người nhận/1 DEMOUSD. Người dùng đã xác nhận “tôi kí đó”: đây là một lần chủ động ký thêm, không phải giảm tiền do thao tác từ chối hoặc tải lại. Đã đóng mục đối chiếu này.

Nếu số dư thực tế thay đổi vì một giao dịch riêng khác, lấy số dư trước phép thử làm mốc và đối chiếu hash, không gửi thêm để ép về các con số ví dụ. Đây là thử nghiệm thiết bị thật; kiểm tra tự động đã có cho nhiều tình huống lỗi không thay thế các mục này. PWA cài đặt vẫn ở TP19.

## Những phần chưa được đóng

- Chuyển SAC và trustline qua tiện ích desktop đã có bằng chứng thật phía trên; vẫn chờ người dùng nghiệm thu toàn bộ mốc và quyết định xử lý các mục mở dưới đây.
- **Ký mobile đã kiểm chứng trustline và chuyển SAC.** Đã có WalletConnect và chữ ký iPhone thực tế trên trang Chrome máy tính; người dùng xác nhận chuyển từ Safari trên chính iPhone, từ chối ký và tải lại/phục hồi đều đạt. Phiên bản iOS/Varial cụ thể chưa ghi nhận, cần bổ sung khi bàn giao thiết bị. PWA cài đặt thuộc TP19.
- **Đối chiếu màn ví đã thực hiện.** Xem [biên bản Figma và ảnh](../design/02-wallet-figma-review.md): dùng token/component MCP và xem trực tiếp prototype 2:198/2:233/2:268; đã chỉnh các điểm lệch trong phạm vi Mốc 2. MCP vẫn giới hạn đọc lớp riêng của frame ví, không tuyên bố toàn bộ app khớp từng pixel. Chờ chủ dự án xem bản trình bày mới.
- Session authentication thuộc TP07; API hiện chỉ dành cho dev local. Chưa có góp quỹ/duyệt chi/quyết toán/QR đơn hàng/PWA cài đặt. Chưa kiểm chứng lại Docker app ở Mốc 2; đường chạy Node là đường nghiệm thu hiện tại.
- Khi mất cả localStorage/capability, worker BE vẫn đối soát nhưng FE chưa có đường khôi phục theo phiên đăng nhập. Không xóa dữ liệu trình duyệt lúc giao dịch chưa rõ; TP07 cần bổ sung quyền truy xuất theo chủ intent.

Chi tiết kỹ thuật: [wallet integration](../wallet-integration.md), [runbook Testnet](../runbooks/testnet-setup.md). Biên bản này ghi những gì đã kiểm chứng, không thay việc người dùng nghiệm thu.

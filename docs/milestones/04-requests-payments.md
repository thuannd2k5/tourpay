# Mốc 4 — Yêu cầu chi, phê duyệt và thanh toán

**Trạng thái: TP09–TP11 đã được chủ dự án nghiệm thu ngày 29/11/2026.** Cập nhật 29/11/2026. Mốc 3 đã nghiệm thu; chưa triển khai Mốc 5. Nhánh `codex/moc-4-spending`.

Các mục cập nhật phía dưới lưu diễn biến kiểm tra; ghi chú chờ nghiệm thu/không commit trước đây là trạng thái lịch sử. Kết luận hiện tại ở mục cuối tài liệu.

## Đã làm

- Tạo yêu cầu chi trực tiếp, chọn người chịu chi phí, chia đều hoặc nhập phần riêng. Có bước xem lại số tiền, người nhận và phần chia trước khi ký. Chia 10 cho ba người theo cent thành 3,34 + 3,33 + 3,33, theo thứ tự thành viên đã khóa.
- Mỗi yêu cầu có mã, phiên bản và hạn 24 giờ theo thời gian Stellar. Người tạo được sửa khi yêu cầu còn mở: tăng phiên bản, bỏ toàn bộ lượt duyệt cũ, giải phóng tiền đã giữ và đặt hạn mới. Quỹ/token cố định; đổi quỹ cần tạo yêu cầu khác. Chưa có yêu cầu QR hoặc hoàn ứng trong mốc này.
- Hai thành viên khác người tạo, bằng hai địa chỉ ví riêng, ký duyệt đúng phiên bản. Mỗi ví chỉ được tính một lượt, không yêu cầu đã góp tiền tối thiểu. Lượt thứ hai chỉ hoàn tất nếu quỹ còn đủ tiền khả dụng; sau đó giữ trước đúng số tiền cần chi.
- Một lượt từ chối kèm lý do đóng yêu cầu. Người tạo có thể hủy trước thanh toán. Thành viên có thể ký xử lý yêu cầu đã hết hạn để giải phóng khoản giữ. Hủy/từ chối/sửa/hết hạn không chuyển token và không giải phóng hai lần.
- Mọi thành viên đã xác nhận có thể ký thanh toán yêu cầu đủ duyệt. Contract kiểm tra quyền, chữ ký, phiên bản, hạn, số dư và khoản giữ ngay khi thực hiện. Chỉ chuyển thành “Đã thanh toán” sau khi SAC chuyển thành công. Nếu chuyển lỗi, giữ trạng thái/quỹ/phần chia như trước giao dịch.
- Thanh toán thành công giảm số dư và tiền giữ, ghi phần chi của từng người đúng một lần; biên nhận gắn với `(contract, fund_id, request_id)`. Yêu cầu đã trả không được trả hoặc sửa lại. Mã giao dịch được đồng bộ từ sự kiện thành công, không tự suy từ nút đã bấm.
- API yêu cầu phiên đăng nhập đúng ví, quyền chuyến đi và quyền contract. Tiếp tục dùng intent/capability, kiểm tra envelope và đối soát đã có ở Mốc 2–3; kết quả chưa rõ phải tra lại cùng intent. Backend không giữ khóa người dùng hoặc tự ký thay.
- Giao diện có danh sách/chi tiết, số dư tổng/đã giữ/khả dụng, người duyệt, chỉnh sửa, lý do từ chối, thanh toán và biên nhận. Reload giữ phiên đọc; ký tiếp cần kết nối lại đúng ví như Mốc 3. Chưa triển khai tự khôi phục kết nối WalletConnect hoặc cài PWA; phần cài đặt PWA thuộc TP19.

## Quỹ mốc 3 và contract mới

Contract Mốc 3 không có hàm chi tiền hoặc nâng cấp. Vì vậy Mốc 4 dùng **contract mới, phiên bản 3**, tạo quỹ mới. Không chuyển hoặc ghi lại 300 DEMOUSD của chuyến đi cũ thành số dư quỹ mới.

Lịch sử triển khai nằm trong `infrastructure/stellar/fund-deployments/`; `fund-deployment.json` chọn bản hiện tại. Chuyến đi đã liên kết tiếp tục đọc đúng contract gốc, không tự đổi contract theo cấu hình mới. UI quỹ cũ hiển thị thông báo và hướng dẫn tạo chuyến đi mới. Contract cũ không bị sửa hoặc thu hồi quyền; đây là giới hạn của bản demo bất biến, không phải tính năng di chuyển quỹ.

**Khi thử: tạo một chuyến đi mới với ba ví đang dùng được.** Các ví đó vẫn dùng được số DEMOUSD còn lại; không cần tạo ví mới hoặc thêm trustline lần nữa. Nếu cần cấp token, kiểm tra trước bằng công cụ vận hành; không ghi đè dữ liệu hay cấp lại tự động sau mỗi lần thử.

## Bằng chứng Testnet của bộ ví vận hành

| Nội dung | Đã xác minh |
| --- | --- |
| Contract v3 | `CB4FRAPOQGMPP7VNJZ2QWHYRFPB5HPAGITQSTREDI7FMOWYGNUO3I4LZ` |
| Wasm SHA-256 | `4c5bb957af1e5793f148c6c6e99c1de19fe377d9dc9540184b4e950b6891c857` |
| Deploy | [14e9c362…174d89](https://stellar.expert/explorer/testnet/tx/14e9c3622226cbb3e5ef1b5258189a5ae90d57a956742543ca7850aa72174d89), ledger 5971434 |
| Quỹ thử | `16152381836319289825`, bốn ví An/Linh/Minh/Vy mỗi ví góp 100 |
| Yêu cầu | #1, phiên bản 1, 120 DEMOUSD cho cửa hàng; chia bốn người, mỗi người 30 |
| Phê duyệt | Linh và Minh, đều khác An là người tạo |
| Thực hiện | Vy ký; [9ec3aefb…23f752](https://stellar.expert/explorer/testnet/tx/9ec3aefb2c4218c54111899d4766c9946cd629242988168aeb8d3ab95d23f752) |
| Sau thanh toán | Quỹ 400 → 280; đã giữ 0; chi phí 120, bốn phần 30; lần đầu xác minh tại ledger 5971507, snapshot kiểm tra lại nằm trong file proof |
| Ví cửa hàng | 108 → 228 DEMOUSD, tăng đúng 120; 108 là số dư trước bài thử |
| Đối soát | SAC thực giữ 280 = hạch toán 280, chênh lệch 0 |

[Deployment hiện tại](../../infrastructure/stellar/fund-deployment.json), [lịch sử deployment](../../infrastructure/stellar/fund-deployments/m4-spending-v1.json), [proof công khai với 16 hash](../../infrastructure/stellar/spending-proof.json).

Bằng chứng này dùng CLI với alias Testnet vận hành, khóa nằm ngoài Git/BE; **không dùng khóa ví cá nhân của chủ dự án**. Nó kiểm chứng contract, SAC và bộ mã dựng lời gọi dùng chung với API. Browser QA riêng kiểm chứng API/giao diện/chuẩn bị/từ chối ký bằng ví giả lập chỉ trả public key, không ký giao dịch. Bài nghiệm thu Varial của người dùng bên dưới vẫn cần thực hiện.

Chạy lại `npm run demo:prove:spending` tra journal/hash cũ, không tự góp hoặc trả thêm. `npm run demo:prove:funds` đọc deployment Mốc 3 đã lưu, không dùng nhầm contract mới. Không xóa journal để thử lại một khoản có thể đã chuyển.

## Đã tự kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| Rust | 27/27: 12 test quỹ trước đó và 15 test yêu cầu/duyệt/thanh toán |
| Unit FE/BE/validators | 193/193 sau sửa màn xem lại ngày 29/11: 102 + 56 + 35 |
| DB/API, schema kiểm tra riêng | 47/47 sau kiểm tra hạn gửi/preflight; không reset database ứng dụng |
| Lint, typecheck, build production FE/BE, Wasm | Đạt |
| Trường hợp tài chính | Cấm tự duyệt/trùng ví; sai phiên bản/hết hạn; không đủ tiền; tranh khoản khả dụng; sửa/hủy/từ chối/hết hạn giải phóng đúng một lần; chuyển lỗi rollback; chặn trả lại; cách ly quỹ; overflow và auth SAC |
| Đồng bộ | 16/16 sự kiện thật v3 và 27/27 sự kiện v2 đọc hợp lệ; thanh toán/phần chia chỉ ghi một lần dù replay; ledger cũ không hạ trạng thái; không đổi contract quỹ đã liên kết |
| Browser | Đọc số dư thật 280/chi 120, biên nhận đúng hash và bốn phần chi; xem lại 10 chia ba trước ký; API chuẩn bị đúng nội dung, từ chối ký không broadcast; reload không tự ký |
| HTTPS/iPhone transport | Build production qua proxy cùng origin; relay WalletConnect thật tạo QR và hủy được; API/database ready; không công khai `.env`; không có lỗi JavaScript |
| Responsive | 320/390/1440 không tràn ngang; [ảnh và giới hạn đối chiếu thiết kế](../design/04-requests-payments-figma-review.md) |

Migration thứ bảy bổ sung bảng `PaymentProjection`, không sửa migration đã áp dụng hoặc xóa dữ liệu.

Rà soát độc lập đã phát hiện ba vấn đề: tiếp tục intent có thể thiếu nội dung đúng khoản chi, quay lại form làm mất bản nháp, và API request chưa chặn snapshot cũ. Đã tái hiện bằng kiểm thử trước khi sửa: bảy trường hợp FE thất bại → 19 trường hợp liên quan đạt; ba trường hợp snapshot cũ thất bại → sáu trường hợp requests DB đạt. Sau sửa chạy lại toàn bộ kiểm tra bên trên. Khi tiếp tục, màn ví cá nhân/màn góp quỹ chỉ dẫn về màn yêu cầu; màn yêu cầu trình bày đúng thao tác, mã, phiên bản, số tiền, người nhận và phần chia gốc trước khi ký. Không có nội dung đúng phiên bản thì không mở ký. Snapshot cũng phải mới bằng hoặc hơn biên nhận thanh toán đã được index cho chính quỹ đó, kể cả khi worker chưa cập nhật ledger của Trip.

**Giới hạn review:** reviewer độc lập bị dừng do hạn mức sử dụng trước khi gửi báo cáo toàn bộ nhánh; không coi vòng review toàn bộ đã hoàn tất hoặc kết luận không còn lỗi. Các phát hiện đã nhận được đã sửa và có kiểm thử hồi quy; nghiệm thu thực tế bằng Varial bên dưới vẫn đang chờ chủ dự án.

### Quyết định triển khai trong mốc này

| Quyết định | Lý do và giới hạn |
| --- | --- |
| Giữ contract v2 và triển khai v3, không nâng cấp quỹ đang giữ tiền | Đúng yêu cầu không có quyền admin vượt quy tắc. Đổi lại phải tạo quỹ mới; token demo đã góp ở v2 chưa có đường chi/di chuyển trong bản đó. |
| Hoàn thiện/test Rust theo TP09 → TP10 → TP11 rồi tích hợp FE/BE chung | Ba màn thao tác dùng chung ABI và pipeline. Trạng thái hoàn thành task chỉ được ghi sau khi nối và kiểm tra đủ; nếu interface sai phải sửa các phần tích hợp cùng nhau. |
| Tối đa 100 yêu cầu/quỹ, mỗi trang 20, mới nhất trước | Giới hạn chi phí đọc trong demo. Đến mức này phải tạo quỹ thử mới; đây không phải cấu hình cho triển khai quy mô lớn. Một intent đang chờ ở trang cũ cần mở trang có đúng yêu cầu để thấy đủ nội dung và tiếp tục. |
| Chi phí của khoản trả trực tiếp định danh bởi contract + quỹ + yêu cầu | Ngăn một khoản trả bị phân bổ hai lần. Không có nghĩa đã triển khai hóa đơn, hoàn ứng hoặc quyết toán; nghiệp vụ đó thuộc mốc sau. |
| Ghép chi tiết/biên nhận trong `ApprovalPanel`, thao tác trong `RequestWorkspace` | Dùng chung dữ liệu và luồng ký; khác cách tách các file nhỏ dự kiến trong kế hoạch, không thay đổi quy tắc tiền. Đổi lại cần giữ component và các kiểm thử thao tác đồng bộ khi bổ sung mốc sau. |

## Bạn chạy thử như sau

Link HTTPS tạm đang chuẩn bị cho nghiệm thu: [TourPay](https://cameras-statistics-bent-crowd.trycloudflare.com). Link chỉ dùng được khi máy và tunnel còn chạy. Không dùng link mốc trước; domain mới cần được kết nối lại trong Varial. Xem [cách khởi động lại](#khởi-động-lại-trên-máy-phát-triển) nếu link ngừng hoạt động.

1. Mở TourPay trên Chrome máy tính hoặc Safari iPhone. Chọn **Kết nối ví iPhone / WalletConnect**, chọn đúng ví Testnet rồi **Đăng nhập bằng ví**. Trên cùng một iPhone, có thể chụp QR và dùng Varial quét ảnh như bài thử đã thành công ở Mốc 2. Trở lại đúng tab TourPay sau khi ký.
2. Tạo **chuyến đi mới**. Mời hai ví còn lại đang dùng được. Từng ví mở TourPay để đăng nhập và ký tham gia; Varial chỉ dùng để kết nối/ký, không hiển thị danh sách chuyến đi.
3. Khi đủ ba thành viên và không còn lời mời chờ, trưởng nhóm ký kích hoạt. Mỗi ví góp **100 DEMOUSD**. Kết quả quỹ mới **300**, mỗi người 100.
4. Trong quỹ, mở **Yêu cầu chi và phê duyệt → Tạo yêu cầu chi**. Nhập mô tả “Khách sạn demo”, số tiền **120**, chọn chia đều cả ba người. Dán địa chỉ cửa hàng bên dưới vào ô **Người nhận**.
5. Bấm **Xem lại yêu cầu**: tổng 120, mỗi người chịu **40**, đúng địa chỉ nhận. Sau đó bấm **Ký tạo yêu cầu** và xác nhận trong ví. Lúc này quỹ vẫn 300, chưa giữ tiền, yêu cầu 0/2 duyệt. Người tạo không có nút tự duyệt.
6. Ví thành viên thứ hai đăng nhập TourPay, mở cùng chuyến đi/yêu cầu và **Ký duyệt**. Sau khi thành công: 1/2, quỹ 300, đã giữ 0.
7. Ví thành viên thứ ba **Ký duyệt**. Sau khi thành công: 2/2, số dư quỹ **300**, đã giữ **120**, khả dụng **180**. Ví đã duyệt không được tính lượt thứ hai.
8. Bất kỳ một trong ba ví mở yêu cầu, kiểm tra lại nội dung rồi bấm **Ký thanh toán 120 DEMOUSD**. Xác nhận một lần trong Varial. Nếu còn “Đang xử lý”, dùng **Kiểm tra trạng thái giao dịch**, chưa tạo khoản thay thế.
9. Thành công: yêu cầu **Đã thanh toán**, quỹ **180**, đã giữ **0**, khả dụng **180**, biên nhận có link Testnet; mỗi người có phần chi 40. Không còn nút trả lại yêu cầu đó. Mở link biên nhận để kiểm tra đúng contract và người nhận. Ví cửa hàng tăng 120; điện thoại của bạn vẫn hiển thị ví cá nhân của bạn, không phải ví cửa hàng.

Địa chỉ cửa hàng DEMOUSD Testnet của dự án:

```text
GAKEY7JIZWKIFGHFBTZDCJQHLS2XY7KXZBOGUKDHN2LQNNZ2JJENXJKF
```

Bộ ví người dùng có ba thành viên nên bài thử **300 → 180**. Bài proof vận hành có bốn thành viên nên **400 → 280**. Hai số này thuộc hai quỹ khác nhau, không phải sai số đồng bộ.

### Kiểm tra sửa/hủy/từ chối ký

Sau bài thanh toán chính, dùng yêu cầu mới nhỏ **10 DEMOUSD** để thử, không cần thanh toán thêm:

- Cho một ví khác duyệt, người tạo sửa 10 thành 12. Sau ký sửa: phiên bản tăng, quay về 0/2, toàn bộ lượt cũ hết hiệu lực. Nếu sửa yêu cầu đã đủ hai lượt thì tiền giữ cũ được giải phóng.
- Để một thành viên khác ký từ chối kèm lý do; yêu cầu thành “Bị từ chối” và không trả được nữa. Hoặc người tạo ký hủy một yêu cầu còn mở; tiền giữ của yêu cầu đó về 0.
- Tạo yêu cầu khác, đến màn Varial thì chọn Cancel. TourPay báo đã từ chối ký; chưa gửi lên mạng. Tải lại không có yêu cầu mới trên contract hoặc trừ tiền. Có thể kết nối lại đúng ví để tiếp tục cùng giao dịch đang mở.
- Sau một thanh toán thành công, tải lại và đọc lại biên nhận: số dư không giảm thêm, phần chi không nhân đôi. Không cần ký lại để xem số dư.

Không cần đợi 24 giờ trong bài thử thủ công; hết hạn theo thời gian chain, giải phóng reserve và chặn chi quá hạn đã có test contract. Thành viên cần ký thao tác hết hạn để thực sự giải phóng tiền; countdown tự về 0 không tự tạo giao dịch.

### Khi có lỗi hoặc phải kết nối lại

- `Connection not found`: vào **Ví cá nhân**, chọn đúng tài khoản trong Varial rồi kết nối WalletConnect lại trên chính domain mới. Không đổi ví trưởng nhóm bằng một ví thành viên khi đang ký thao tác của trưởng nhóm.
- “Chờ ký · Chưa gửi lên Stellar”: hash có thể đã tính trước nhưng chưa tồn tại trên explorer. Dùng **Tiếp tục giao dịch đang mở** khi đã kết nối đúng ví. Không coi đây là tiền đã trừ.
- “Chưa xác định kết quả”: giữ nguyên intent, bấm kiểm tra trạng thái. Không xóa dữ liệu trình duyệt để tạo thanh toán thay thế.
- Sửa nội dung/lượt duyệt từ tab khác: làm mới để đọc phiên bản hiện tại. Contract từ chối chữ ký cho phiên bản cũ; không lấy trạng thái trình duyệt làm căn cứ chuyển tiền.
- Reload giữ phiên đăng nhập để đọc, nhưng kết nối ví ký cần quét lại như Mốc 3. Đây là giới hạn đã ghi nhận, không làm mất token/quỹ.

## Khởi động lại trên máy phát triển

Thực hiện tại `D:\LearnCode\videcode\TourPay`. Nếu dịch vụ đã chạy thì không mở thêm một bản cùng cổng. Nếu vừa sửa code, dừng FE/BE trước khi build.

```powershell
docker compose up -d --wait postgres
npm run db:migrate
$env:NEXT_PUBLIC_API_URL = '/api/backend'
npm run build
```

Sau đó giữ ba terminal riêng:

```powershell
# Terminal API
npm run start --workspace=@tourpay/be
```

```powershell
# Terminal FE, chạy từ thư mục gốc TourPay
node node_modules/next/dist/bin/next start fe --hostname 127.0.0.1 --port 3100
```

```powershell
# Terminal HTTPS, phương thức công khai tạm đã được chủ dự án cho phép
& .\.local\tools\cloudflared.exe --no-autoupdate tunnel --url http://127.0.0.1:3100 --protocol http2
```

Nếu URL mới khác, thêm chính xác origin mới vào `FE_ADDITIONAL_ORIGINS` trong `.env` (danh sách phân cách dấu phẩy), khởi động lại API. Không thêm wildcard. Mở `/dev/health` trên URL mới, phải hiện API ready/database connected. Chỉ FE được tunnel; database vẫn local. Không dùng `docker compose down -v`, xóa migration/journal hoặc tạo lại môi trường token để sửa lỗi giao diện.

Sau khi các bước chính và kiểm tra từ chối/tải lại đạt, báo kết quả để ghi nhận nghiệm thu Mốc 4. **Chỉ bắt đầu Mốc 5 khi chủ dự án yêu cầu.**

## Sửa lỗi đóng nhầm hộp xác nhận trên Varial — 29/11/2026

Chủ dự án báo chạm ra ngoài khi đang xác nhận làm hộp ký trên điện thoại biến mất, trong khi TourPay đứng ở “Đang xử lý”. Mã cũ chờ Promise ký mà không có giới hạn chờ tại ứng dụng; nút kiểm tra cũng bị khóa theo trạng thái đang ký. Việc đóng hộp ký không được web nhận thành một kết quả từ chối, nên màn hình không tự thoát chờ.

Đã xác minh riêng chuyến đi `8ab4f955-8d18-423d-ad68-afc35571d3a4`, quỹ `1678378960822415474`:

- Hash `0257b23bd0ad0d9c10554ddb9d5b13bba85935238b591597bdae45bd37de7bf9` là `APPROVE_REQUEST` của ví GDH7FP…VAFT. Backend ghi `EXPIRED / NOT_SUBMITTED_BEFORE_EXPIRY`, chưa broadcast; RPC trả `NOT_FOUND`. Đây chưa phải thanh toán thành công hoặc thất bại trên chain.
- Snapshot tại ledger 5972537: quỹ vẫn **300**, giữ **0**; “ăn uống” v1 #17254515591825316640 có một lượt duyệt GA2YCY…UIQZ, “đặt phòng” v2 #14289436930404883374 chưa có lượt duyệt. Chưa có khoản thanh toán.

Bản sửa chỉ thay đổi FE, không đổi contract, backend hay quỹ:

1. Khi chờ ký có **Dừng chờ ký**; **Kiểm tra trạng thái giao dịch** vẫn dùng được. Dừng chờ giữ nguyên intent/key/token/nội dung để đối soát, không hủy yêu cầu chi trên contract.
2. Chờ tối đa **90 giây**, hoặc ngắn hơn nếu lượt ký sắp hết hạn. Mốc 90 giây là thời gian chờ giao diện, không thay hạn 24 giờ của yêu cầu chi. Lượt ký đã quá hạn không được mở lại; kiểm tra backend trước khi tạo lượt ký khác.
3. Phản hồi ký về sau khi dừng/hết giờ/rời màn hình không được tự gửi lên mạng. Ký lại còn hạn dùng đúng intent cũ với xác nhận mới; nếu backend đã xác nhận intent hết hạn thì mới được tạo lượt ký mới cho cùng yêu cầu chi. Không tự thử thanh toán thay thế khi kết quả chưa rõ.
4. Trạng thái/hash hiển thị phải thuộc intent hiện tại. Hash còn chờ ký hoặc đã hết hạn chưa được gửi không còn link explorer gây nhầm. Kết quả đối soát cũ không được ngắt lượt ký của intent mới.

Đã có kiểm thử tái hiện trước sửa cho dừng chờ, ví không phản hồi, chữ ký trả muộn, timeout 90 giây, prepared hết hạn, đối soát báo hết hạn khi đang chờ, dừng trước khi mở signer và kết quả đối soát intent cũ. Bộ kiểm thử sau sửa: **171 unit**, lint/typecheck/build đạt. DB/API 44 và Rust 27 là kết quả nền Mốc 4, không chạy lại vì lỗi này không thay BE/contract.

Browser HTTPS với API thật và ví kiểm tra chỉ trả public key: cố tình không trả lời ký → dừng chờ → trả phản hồi cũ → bấm tiếp tục và từ chối lần mới. Chỉ có **một lần prepare**, không submit/broadcast, reload không tự ký, layout 320/390/1440 đạt. Đây chưa phải xác nhận sửa được hành vi hộp thoại bên trong Varial trên thiết bị thật; cần người dùng thử lại.

**Thử lại trường hợp vừa báo:**

1. Tải lại TourPay bằng `Ctrl+Shift+R` để lấy bản sửa. Đăng nhập/kết nối đúng ví **GDH7FP…VAFT** trong Varial.
2. Mở chuyến đi đang dùng → chọn **“ăn uống” v1**, kiểm tra đang có 1/2 duyệt. Nếu có giao dịch cũ, bấm kiểm tra trạng thái cho tới khi xác nhận hết hạn; không xóa dữ liệu trình duyệt để bỏ qua intent.
3. Bấm **Ký duyệt**. Nếu đóng nhầm hộp trên điện thoại hoặc không thấy yêu cầu, bấm **Dừng chờ ký** trên web → **Kiểm tra trạng thái giao dịch** → **Tiếp tục giao dịch đang mở** nếu còn hạn. Đây là yêu cầu xác nhận ký mới cho cùng giao dịch; nếu backend đã xác nhận hết hạn, bấm Ký duyệt lại trên chính yêu cầu chi đó.
4. Nếu Varial còn hiện hộp ký cũ, từ chối hộp đó trước. Nếu yêu cầu mới vẫn không hiện: về Ví cá nhân, ngắt/kết nối WalletConnect lại đúng ví GDH7FP…VAFT, rồi quay lại chuyến đi và đọc trạng thái trước khi ký.
5. Sau khi lượt duyệt thứ hai thành công: **2/2**, quỹ **300**, giữ **120**, khả dụng **180**. Sau đó mới thử ký thanh toán như hướng dẫn chính; không cần tạo lại chuyến đi hoặc góp thêm tiền.

## Phục hồi yêu cầu còn giữ trong Varial — cập nhật tiếp ngày 29/11

Thiết bị người dùng: **Varial v1.31.30 / iOS 26.2**. Người dùng thử dừng rồi tiếp tục nhưng điện thoại vẫn không hiện hộp ký. Khi đóng hẳn Varial rồi mở lại, **hộp ký cũ xuất hiện lại**. Điều này xác nhận dừng chờ ở TourPay không đồng nghĩa ví đã trả lời yêu cầu cũ.

Đã đọc [mã đúng tag v1.31.30 của WalletKitProvider](https://github.com/stellar/freighter-mobile/blob/v1.31.30/src/providers/WalletKitProvider.tsx) và mã nguồn SignClient 2.26.1 đang cài. Ví xử lý yêu cầu tuần tự; đóng hộp được dự định đi qua nhánh từ chối/dọn trạng thái. Hành vi thực tế trên thiết bị cho thấy yêu cầu cũ vẫn tồn tại. Chưa có log native để khẳng định callback iOS cụ thể nào không chạy; không coi đây là lỗi chữ ký hoặc số dư contract.

**Bản sửa trước chỉ dừng Promise trên web; chưa mô hình hóa yêu cầu còn chờ ở WalletConnect.** Bản bổ sung:

- Mỗi kết nối chỉ có một yêu cầu ký chưa được trả lời. Ký lại trong lúc yêu cầu cũ còn chờ bị chặn trước khi chuẩn bị/gửi thêm, thay vì xếp thêm yêu cầu mà điện thoại không mở.
- Sau dừng chờ, nếu ví còn yêu cầu cũ, hiển thị **Khôi phục xác nhận trong Varial**; tạm ẩn nút Tiếp tục và khóa thao tác ký mới. Người dùng đóng hẳn/mở lại Varial, chọn đúng ví, bấm Cancel/Từ chối ở hộp cũ, rồi **Kiểm tra lại sau khi từ chối**.
- Khi nhận được phản hồi JSON-RPC từ ví, gỡ trạng thái chờ để có thể ký tiếp cùng intent còn hạn. Nếu chỉ nhận lỗi cục bộ/timeout mà chưa biết ví đã trả lời, yêu cầu kết nối mới. Nút **Ngắt phiên cũ và kết nối lại** đóng phiên đã chọn và đưa về Ví cá nhân để quét QR mới; không xóa cookie/token giao dịch, không tự ký hoặc tự chuyển tiền.
- Kết quả từ phiên cũ không được gỡ trạng thái chờ của phiên mới. Từ chối đúng nút trên ví khác với chỉ đóng giao diện/chỉ dừng chờ trên web. Nếu nhiều hộp ký cũ hiện lần lượt sau khi mở ví, từ chối hết trước khi thử lại.

Kiểm thử: năm trường hợp mới thất bại trước sửa → 26 trường hợp liên quan đạt. Bổ sung tích hợp `TransactionFlow + StellarWalletAdapter + WalletConnectPort` và React UI dùng chính port WalletConnect, mô phỏng ví giữ yêu cầu cho tới Cancel: dừng không giải phóng giả trạng thái protocol; không prepare/gửi lặp; Cancel cũ rồi kiểm tra cho phép ký lại đúng intent/key/token. **178 unit**, lint/typecheck/production build đạt. Browser HTTPS dùng API thật kiểm tra luồng chuẩn bị/dừng/phản hồi muộn/thử lại, 320/390/1440; relay thật tạo/hủy QR thành công. Các kiểm thử mô phỏng không thay cho việc người dùng thử hộp ký native sau bản sửa này.

### Bằng chứng người dùng đã hoàn thành luồng chi chính

Lượt duyệt thứ hai của “ăn uống” đã thành công, sau đó người dùng thực hiện [thanh toán 120 DEMOUSD](https://stellar.expert/explorer/testnet/tx/54c91d63e5d35203417b99f631de736f068798227e96bfc2d127b2d4bd29aa58), trạng thái RPC `SUCCESS`, ledger **5978578**. Snapshot kiểm tra lại ledger **5978660**: quỹ **180**, đã giữ **0**, “ăn uống” v1 `Paid` với hai lượt duyệt; “đặt phòng” v2 `Pending`, chưa có lượt duyệt. Vấn đề đang kiểm tra là phục hồi hộp ký cho “đặt phòng”, không phải trả lại “ăn uống”. Chưa đánh dấu nghiệm thu toàn bộ Mốc 4 khi phục hồi trên thiết bị chưa được người dùng xác nhận.

### Thử lại trên thiết bị

1. Ở Varial, **Cancel/Từ chối hộp ký cũ** đã xuất hiện lại. Nếu còn hộp cũ khác, từ chối tiếp. Không xác nhận các yêu cầu cũ chỉ để làm chúng biến mất.
2. Tải lại TourPay bằng `Ctrl+Shift+R`. Mở đúng chuyến đi hiện tại và yêu cầu **đặt phòng v2**. Không tạo lại quỹ hoặc góp thêm token.
3. Nếu còn bảng khôi phục, bấm **Kiểm tra lại sau khi từ chối**. Khi yêu cầu cũ đã kết thúc và intent còn hạn, nút Tiếp tục xuất hiện. Nếu backend đã xác nhận intent hết hạn, thực hiện Ký duyệt trên chính yêu cầu chi đó.
4. Nếu bảng yêu cầu kết nối mới hoặc vẫn chưa phục hồi, bấm **Ngắt phiên cũ và kết nối lại** → chọn đúng ví **GA2YCY…UIQZ** → quét QR WalletConnect mới → đăng nhập lại → trở về chuyến đi. Không tái dùng QR của phiên đã ngắt.
5. Thử ký lại một lần và xác nhận trong Varial. Nếu GA2YCY đã duyệt thì không dùng lại ví đó để tính thêm lượt; dùng thành viên còn lại cho lượt thứ hai. Phần thanh toán “ăn uống” đã ghi nhận một lần và không được thực hiện lại.

## Cập nhật hạn ký và tài nguyên — 29/11/2026, chờ người dùng kiểm tra

Các bước thử ở mục này thay thế hướng dẫn thử “đặt phòng” ở trên. Người dùng yêu cầu **chưa commit** phần đang sửa cho tới khi họ xác nhận chạy đúng; thay đổi hiện chỉ nằm trong working tree.

Đối chiếu lịch sử cho thấy:

- Intent duyệt “xem phim” `2733f98d-da32-416a-8e97-53f098672e99`, hash `2ce5935e3f8b7c0b79d1cbcc68071b366f879b4a21b0a136a15da20beaec79cb`: được phát lúc `02:19:18.211 UTC`, maxTime `02:19:19 UTC`. Chỉ còn khoảng 0,8 giây; RPC không tìm thấy giao dịch và đối soát đã xác nhận `EXPIRED / PROVEN_NOT_INCLUDED`. Không ghi nhận lượt duyệt này.
- Một lần hủy “đặt phòng” trước đó, hash `54e782606c79a977fcf20e4a6bbf9d9bd46dcb1b6c8239b48bbf11ef18d80856`, thực sự `FAILED` ở ledger 5978953 với `resource_limit_exceeded`. Trạng thái quỹ đã thay đổi sau khi chuẩn bị giao dịch là một nguyên nhân có thể dẫn tới ngân sách cũ không đủ; không khẳng định chính xác tài nguyên nào nếu chưa có trace native/RPC đầy đủ. Lần hủy sau đã thành công.

Bổ sung trong bản thử:

1. Chỉ mở ký khi còn hơn 45 giây; dừng chờ sau tối đa 90 giây và luôn giữ lại 30 giây cho đối soát trước gửi/RPC/xác nhận ledger. FE và BE đều chặn gửi sát hạn; gateway kiểm tra lại sau khi xác minh mạng. Đây là khoảng dự phòng, không bảo đảm mạng luôn xác nhận trong 30 giây.
2. Tại bước chuẩn bị, yêu cầu RPC tính dự phòng CPU bằng `cpuInstructions: 100000`; phí và tài nguyên vẫn do RPC tính trước khi người dùng ký. Kiểm tra trực tiếp cho thấy mô phỏng lại một envelope đã lắp auth có thể cần thêm CPU/phí dù chưa đổi nghiệp vụ. Không tự sửa phí hoặc ngân sách sau khi ký.
3. Trước lần gửi đầu tiên, mô phỏng lại bản đã ký, so sánh CPU, số byte đọc/ghi, footprint và phí tài nguyên với ngân sách đã ký. Nếu không còn đủ hoặc cần restore, chưa broadcast và giữ nguyên intent cho tới khi hết hạn. Không tự chuẩn bị/khởi động lượt ký thay thế.
4. Giữ mã từ chối RPC và lý do lỗi on-chain đã xác minh, hiển thị lời giải thích cho người dùng. RPC từ chối vẫn được đối soát, không tự coi là bằng chứng chưa từng vào mạng. Dừng retry khi không còn khoảng dự phòng; lịch sử đầy đủ hoặc kết quả chain mới cho phép kết luận cuối cùng.
5. Đọc lại trạng thái PREPARED mỗi 10 giây để phát hiện hết hạn mà không tự mở ví. Phân biệt chờ phản hồi trên web (tối đa 90 giây), hạn envelope (3 phút), và hạn yêu cầu chi (24 giờ).

**Giới hạn Varial vẫn áp dụng:** web không có API điều khiển hộp xác nhận native của Varial. Chạm vùng trống chưa chắc gửi Cancel về WalletConnect; không xếp thêm lượt ký khi phản hồi cũ còn chờ. Phải đóng hẳn/mở lại Varial, chọn đúng ví và từ chối các hộp cũ; nếu mất phản hồi protocol thì ngắt phiên cũ và tạo kết nối mới. Các thay đổi này không tuyên bố đã sửa callback native của Varial.

Kiểm tra tự động: FE 99, BE 56, validators 35 = **190 unit**; **47 kiểm thử DB/API**, lint, typecheck, production build FE/BE đạt. RPC Testnet kiểm tra chuẩn bị/mô phỏng lại **chỉ đọc**, envelope giữ nguyên. Trình duyệt HTTPS thật: relay QR/hủy kết nối/API ready; chuẩn bị/dừng/chữ ký muộn/thử lại cùng intent, không broadcast; bố cục 320/390/1440 và reload không tự ký đạt. Fixture trình duyệt mô phỏng extension không phản hồi, không phải bằng chứng hộp native iPhone đã hoạt động sau sửa. Không triển khai contract mới, không chuyển tiền thay người dùng.

### Bài test tiếp theo trên iPhone

Snapshot Testnet ledger **5979258**: quỹ **180 DEMOUSD**, giữ **0**; “ăn uống” đã thanh toán 120, “đặt phòng” đã hủy, **“xem phim” v1 — 60 DEMOUSD, 0/2 duyệt**, phân bổ 30/20/10. Dùng “xem phim” cho lần thử tiếp theo; không thanh toán lại “ăn uống” và không duyệt lại “đặt phòng” đã hủy.

1. Đóng hẳn/mở lại Varial, chọn **GA2YCY…UIQZ**, Cancel/Từ chối hết hộp ký cũ. Nếu TourPay vẫn yêu cầu kết nối mới, ngắt phiên cũ và quét QR mới đúng domain HTTPS hiện tại.
2. Tải lại bản thử (`Ctrl+Shift+R` trên máy tính), mở chuyến đi → “xem phim”. Kiểm tra trạng thái intent cũ đến khi EXPIRED; khi đó bấm **Ký duyệt** trên chính yêu cầu chi hiện có, xác nhận sớm ở hộp ký mới. Không bấm tiếp tục một envelope sắp hết hạn.
3. Mong đợi **1/2 duyệt**. Nếu thử đóng hộp bằng chạm vùng trống: bấm Dừng chờ ký, mở lại Varial để Cancel hộp cũ; không bấm liên tục để xếp thêm yêu cầu. Nếu envelope hết hạn, kiểm tra tới trạng thái cuối rồi ký mới trên cùng yêu cầu chi. Báo lại nếu vẫn không xuất hiện hoặc xác nhận rồi chưa cập nhật.
4. Sau khi lượt đầu đúng, có thể dùng **GDH7FP…VAFT** duyệt lượt hai: giữ 60, khả dụng 120 trong quỹ 180. Chỉ khi chủ dự án muốn thanh toán khoản này mới ký thực hiện chi: quỹ còn 120, giữ 0. Không cần trả thêm để chỉ kiểm tra phục hồi hộp ký.

Mốc 4 vẫn chờ xác nhận trên thiết bị; chưa tự chuyển mốc hoặc commit.

## Kết quả thử bổ sung do chủ dự án báo — 29/11/2026

Chủ dự án xác nhận đã thử thành công: chỉ một thành viên chịu toàn bộ chi phí; phân bổ không đều; một thành viên từ chối kèm lý do; người tạo hủy sau khi đủ hai lượt duyệt; và thanh toán thành công. Đây là kết quả thủ công do người dùng báo, chưa gắn thêm hash cho từng bài thử trong lần cập nhật này. Không suy ra rằng trường hợp đóng hộp Varial bằng chạm ngoài đã được xác nhận phục hồi sau bản sửa mới.

Các kiểm tra thủ công cuối trước khi chốt Mốc 4:

| Trường hợp | Cách thử và kết quả mong đợi |
| --- | --- |
| Sửa yêu cầu đã được duyệt | Ví dụ yêu cầu 10 đã đủ hai lượt duyệt và giữ 10. Người tạo sửa thành 12 hoặc đổi người nhận/phần chia. Phiên bản tăng, về 0/2 duyệt, giải phóng 10 đã giữ, số dư tổng không đổi. Chưa thể thanh toán cho tới khi hai ví khác duyệt đúng bản mới. |
| Hai yêu cầu tranh tiền khả dụng | Ví dụ quỹ khả dụng 100: A giữ 80 sau hai lượt duyệt; B trị giá 40 chỉ đạt một lượt, lượt thứ hai bị chặn vì chỉ còn 20 khả dụng. Hủy A trả lại khả dụng; sau đó B mới có thể hoàn tất duyệt. Không cần thanh toán để kiểm tra. Dùng số tiền phù hợp số dư thực tế. |
| Tải lại sau thanh toán | Mở lại đúng yêu cầu đã trả và biên nhận. Không còn thao tác trả lần hai; số dư và phần chi không bị ghi thêm, giao dịch biên nhận không đổi. |
| Phục hồi hộp Varial bị ẩn | Trên bản mới, cố ý chạm ngoài hộp ký → Dừng chờ ký → đóng hẳn/mở lại Varial → chọn đúng ví và Cancel hộp cũ → kiểm tra trạng thái. Tiếp tục cùng envelope nếu còn đủ thời gian, hoặc đợi xác nhận hết hạn rồi ký envelope mới cho cùng yêu cầu chi. Xác nhận mới cập nhật đúng một lượt/thao tác, không treo vô hạn hay tự gửi chữ ký cũ. |

Cấm người tạo tự duyệt, cấm một ví tính hai lượt, không chuyển khi chỉ có một lượt, hết hạn 24 giờ, chuyển token lỗi rollback và cách ly quỹ đã có kiểm thử tự động; không yêu cầu người dùng chờ 24 giờ hoặc lặp lại toàn bộ bộ kiểm thử đó. QR, hoàn ứng và quyết toán thuộc mốc sau. Mốc 4 vẫn chờ xác nhận những trường hợp còn thiếu; chưa commit hoặc bắt đầu Mốc 5.

## Nghiệm thu bổ sung và sửa màn xem lại — 29/11/2026

Chủ dự án xác nhận: thanh toán trùng bị chặn; khi khoản chi vượt khả dụng thì lượt đầu vẫn được duyệt, lượt cuối bị chặn với thông báo thiếu tiền; phục hồi hộp Varial theo hướng dẫn đã hoạt động. Phần sửa yêu cầu đã tăng phiên bản, về 0/2 và buộc hai thành viên duyệt lại. Tuy nhiên sau ký sửa, màn “Xem lại trước khi ký” có lúc không đóng dù dữ liệu đã đổi; phải mở lại để thấy chi tiết mới. Đây là lỗi trình bày/phục hồi giao diện.

Intent sửa yêu cầu “ngủ” #17649838739884204561: 942bf550-b4ac-43f1-abb4-41bfdee2b2dd có trạng thái SUCCESS, hash 4e1f68b47c410f1e09ea162e402bbb432f918def1bcce0a7363bcb664d859b8a. FE chỉ đóng màn xem lại khi submit ban đầu trả về kết quả, nhưng chưa đóng màn khi phản hồi bị mất/lỗi được đối soát thành công sau đó. Đã tái hiện nhánh này bằng kiểm thử, không khẳng định đây là toàn bộ dấu vết mạng của lần thao tác trên thiết bị.

Bản sửa gắn màn đã gửi với đúng nội dung thao tác. Khi đối soát xác nhận đúng giao dịch đó SUCCESS, đóng màn xem lại, xóa lỗi cũ, chọn đúng yêu cầu đã sửa và làm mới dữ liệu; không tự gửi giao dịch khác. Kết quả của yêu cầu khác hoặc kết quả cũ không đóng bản nháp mới. Hook cũng bỏ lỗi submit cũ khi chính intent đó đã thành công; lỗi đọc trạng thái và lỗi intent mới vẫn hiển thị.

Trước sửa: một kiểm thử màn xem lại không đóng và một kiểm thử lỗi submit còn giữ sau SUCCESS thất bại. Sau sửa: 12 kiểm thử liên quan đạt; toàn bộ **193 unit (FE102/BE56/validators35)**, lint, typecheck, build FE đạt. Browser HTTPS thật kiểm tra lại API/dừng ký/phản hồi muộn/thử lại cùng intent/từ chối/reload và 320/390/1440 đạt; fixture không broadcast. Không thay BE/contract trong lần sửa giao diện này, không cần chạy lại DB/Rust.

**Thử lại duy nhất phần giao diện:** tải bản mới bằng Ctrl+Shift+R, kết nối lại đúng ví người tạo nếu cần, chọn yêu cầu còn mở → Sửa nội dung → Xem lại → Ký tạo phiên bản mới. Sau thành công phải tự về danh sách/chi tiết đúng yêu cầu, phiên bản tăng một, 0/2 duyệt, không còn lỗi cũ, không cần F5 hoặc ký lần hai. Có thể chỉ sửa mô tả; không cần thanh toán thêm.

**Varial:** đóng/mở lại chỉ là biện pháp khôi phục khi hộp ký native bị ẩn mà yêu cầu protocol còn chờ, theo hành vi đã quan sát ở Varial1.31.30/iOS26.2. Không phải bước cần làm mỗi lần ký. TourPay không có API ép mở hộp xác nhận bên trong ví; giới hạn này vẫn ghi rõ dù bài phục hồi đã được chủ dự án xác nhận đạt.

Mốc 4 còn chờ xác nhận bản sửa giao diện trên; chưa commit theo yêu cầu chủ dự án, chưa bắt đầu Mốc 5.

## Chốt nghiệm thu Mốc 4 — 29/11/2026

Chủ dự án xác nhận bản sửa cuối đã chạy đúng và yêu cầu commit, đồng thời kiểm tra điều kiện chuyển mốc. Đã ghi nhận các bài thử: một người chịu chi phí; chia không đều; hai người duyệt; từ chối có lý do; hủy sau đủ duyệt; sửa tăng phiên bản/về 0/2 và tự về chi tiết mới; thanh toán thành công; chống trả trùng; chặn lượt duyệt cuối khi thiếu khả dụng; phục hồi hộp ký Varial theo runbook. Không còn bài thử giao diện nào đang chờ trong Mốc 4.

Kiểm tra lại trước commit: 193 unit, 47 DB/API, 27 Rust; lint/typecheck/build FE/BE. Vòng rà soát độc lập bổ sung đã đọc vòng đời yêu cầu/reserve/auth/rollback/cách ly quỹ, envelope/đối soát/snapshot/projector, hạn ký/preflight và phục hồi UI; không phát hiện lỗi Important/Critical trong phạm vi rà soát. Vòng này bổ sung phần review trước đó bị gián đoạn.

Mốc 4 được chốt nghiệm thu chức năng. Giới hạn vẫn giữ: preflight không bảo đảm trạng thái mạng đứng yên tới lúc giao dịch được xác nhận; UNKNOWN cần đối soát; Varial đóng nhầm hộp ký có thể cần mở lại ví rồi Cancel. Không yêu cầu đóng/mở ví ở lượt ký bình thường.

Có thể bắt đầu **Mốc 5 — TP12: hóa đơn và hoàn tiền ứng trước** khi chủ dự án yêu cầu. TP12 gồm kho S3-compatible private, quyền upload/download, khoản ứng và định danh chống ghi/trả trùng; hai người khác người tạo duyệt hoàn ứng, không tính chi phí lần hai. Contract v3 bất biến chưa có ABI hoàn ứng: triển khai revision/quỹ demo mới khi làm phần đó, bảo toàn quỹ và lịch sử v3. Chưa thực hiện Mốc 5 trong lần chốt này; QR nằm ở Mốc 6.

Chủ dự án đã cho phép commit tại máy; chưa yêu cầu push hoặc merge.

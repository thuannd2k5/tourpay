# Mốc 6 — Cửa hàng và thanh toán QR

**TP13–TP14 đã được chủ dự án nghiệm thu ngày 30/11/2026 và cho phép chốt commit Mốc 6.** Chưa triển khai quyết toán Mốc 7.

## Luồng đã triển khai

- **Cửa hàng demo**: cửa hàng kết nối ví Testnet, nhập mã đơn và số tiền, xem lại rồi ký. Người nhận là chính ví cửa hàng. QR chỉ xuất hiện sau khi đọc được đơn đã xác nhận trên contract.
- **Quét QR**: mở camera sau khi bấm nút, tải ảnh PNG/JPEG hoặc nhập nội dung QR. Ảnh được giải mã tại trình duyệt, không tải lên máy chủ. QR này là đơn cửa hàng, khác QR kết nối WalletConnect.
- QR chỉ mang phiên bản, mạng, contract, ví cửa hàng và mã đơn. App đọc lại số tiền, token, người nhận và hạn từ contract. Không lấy số tiền từ ảnh/JSON làm căn cứ chuyển tiền.
- Chọn quỹ đang hoạt động cùng contract; chọn người chịu chi phí/chia đều hoặc nhập phần riêng; xem lại rồi ký tạo yêu cầu. Số tiền và người nhận bị khóa theo đơn.
- Hai thành viên khác người tạo phải duyệt. Lượt thứ hai giữ tiền, chưa chuyển token. Thành viên bấm thực hiện để chuyển từ quỹ đến cửa hàng, ghi chi phí và đánh dấu đơn đã trả trong cùng giao dịch.
- Một đơn chỉ trả thành công một lần trên toàn contract, kể cả hai quỹ cùng tạo yêu cầu. Quỹ thua không bị trừ tiền; người tạo hủy hoặc thành viên xử lý hết hạn để giải phóng khoản giữ.
- Đơn hết hạn sau 15 phút theo thời gian Stellar. Yêu cầu QR cùng hạn đơn; sửa phần chia không gia hạn đơn và làm mất các lượt duyệt cũ. Đơn thường vẫn có hạn 24 giờ.

## Điều kiện chạy thử

ABI v5 là contract mới bất biến. **Tạo chuyến đi/quỹ mới cho Mốc 6**, dùng lại các ví đang hoạt động; không đổi contract của quỹ cũ hay di chuyển số dư cũ. Mốc 3–5 vẫn đọc/thao tác theo deployment tương ứng.

Chuẩn bị ba ví thành viên đã có DEMOUSD và một ví cửa hàng có XLM Testnet, trustline DEMOUSD. Có thể dùng một ví thử khác làm cửa hàng; phần chia chỉ ghi ai chịu chi phí, không chia tiền trả cửa hàng thành nhiều ví nhận.

## Chủ dự án kiểm tra

1. Tạo quỹ mới, mời hai người, cả hai ký tham gia, kích hoạt/khóa danh sách, mỗi người góp 100 → quỹ **300**.
2. Trên cửa sổ/profile riêng dùng ví cửa hàng: mở **Cửa hàng**, tạo mã chưa dùng như `CAFE-001`, số tiền **40**. Ký và giữ màn hình QR. Mã gồm A–Z, 0–9, `-`, `_`, dài 1–32 ký tự; không dùng lại mã cũ dù đã hết hạn.
3. Bằng ví thành viên: mở **Quét QR** trên Safari iPhone, cho phép camera và quét QR cửa hàng. Thử cả tải ảnh QR nếu cùng một điện thoại. Kiểm tra đúng đơn, ví nhận, **40** và hạn; chọn quỹ mới và phần chia rồi ký.
4. Hai ví còn lại mở **Yêu cầu chi**, lần lượt duyệt trước hạn 15 phút. Sau đủ duyệt: quỹ **300**, giữ **40**, khả dụng **260**. Thực hiện thanh toán: quỹ **260**, giữ **0**, ví cửa hàng tăng **40**; chi phí chỉ ghi một lần.
5. Quét lại cùng đơn: phải hiện đã thanh toán và không cho tạo khoản trả khác. Reload cả hai giao diện giữ nguyên số liệu, xem được liên kết giao dịch đã xác nhận.
6. Thử camera bị từ chối quyền → vẫn dùng ảnh/nội dung QR. Thử JSON sai mạng, contract chưa đăng ký hoặc thêm số tiền/người nhận → bị chặn. Thử đơn hết hạn → không duyệt/thực hiện được, không chuyển tiền.
7. Thử Cancel trong ví và phục hồi hộp ký theo [runbook iPhone](../runbooks/iphone-wallet.md): tiền không đổi, không tự gửi lại giao dịch chưa rõ kết quả. Đóng/mở lại Varial là cách khôi phục lỗi hộp ký của ví, không phải bước của mỗi lần thanh toán.

Để thử hai quỹ cùng trả: chuẩn bị cả hai quỹ trước khi tạo đơn; tạo yêu cầu và đủ hai lượt duyệt ở cả hai, trả ở quỹ A, thử quỹ B. B bị chặn, số dư không giảm; hủy yêu cầu B để tiền giữ về 0. Không tự chuyển qua đơn khác để retry.

## Giới hạn và quyết định triển khai

- Không có quyền quản trị bỏ qua phê duyệt. Cửa hàng tự ký nhận về ví mình; bản demo không có danh sách cửa hàng được cấp phép riêng. Contract chứng minh địa chỉ ký, không chứng minh danh tính doanh nghiệp.
- Định danh đơn là ví cửa hàng + mã đơn trong đúng contract/mạng. Đơn bất biến, chưa có sửa/hủy đơn; sai nội dung tạo mã mới. Một người có nhiều ví vẫn có thể điều khiển nhiều địa chỉ.
- Tham chiếu đơn trong ABI v5 dùng hai trường tùy chọn `order_merchant` và `order_id`; API ghép thành `orderRef`. Các ABI cũ giữ riêng.
- Hạn thanh toán là trường dữ liệu, khác TTL lưu trữ. Đơn và dấu đã trả dùng persistent storage. Simulation đọc không gia hạn TTL; tiếp tục theo [runbook contract](../runbooks/fund-contract.md), chưa có daemon tự phục hồi.
- Dữ liệu lịch sử được đồng bộ từ sự kiện xác nhận. Chi tiết đơn đọc lại contract; lỗi API không đổi thành trạng thái đã trả.
- Chỉ dùng Figma Mobile đã chốt. Đọc được overview, nhưng giới hạn Starter ngăn đọc riêng frame QR; giao diện mới dùng thành phần/màu/chữ hiện có, chưa xác nhận khớp từng pixel với frame QR.
- Camera Safari/iPhone và chuyển ứng dụng ví cần chủ dự án kiểm tra trên máy thật; kiểm thử trình duyệt tự động không thay thế phần này.

[Chạy lại môi trường](../runbooks/merchant-qr.md). Bằng chứng và kết quả kiểm tra ở dưới.

## Bằng chứng và kiểm tra kỹ thuật

- Revision **m6-qr-v1**, ABI **5**, contract `CC5WVLCY5EQJJPOZZK76NDNGQWU5I7OTI54HBXD7MZUZ7GJD7XKJK6QU`, Wasm SHA-256 `38f4eb6499ae9307fc0fab72abe7421186e426af4d144846d149b12382e84ec9`.
- [Deploy](https://stellar.expert/explorer/testnet/tx/bc817ca78d6758b094d341482ce832eb90ba368e8a3cc468bdff37b7bbc3da47), ledger 5998605.
- [Trả đơn BKK-001 = 40](https://stellar.expert/explorer/testnet/tx/d6ae78dd5a9d1e3d84273a3b14dfab4ab74fd2bec3685e6db9dd230a04bc1902). Quỹ vận hành bốn người: 400 → chi 120 còn 280 → hoàn ứng 40 còn 240 → QR 40 còn **200**. Tổng chi phí **200**, mỗi người **50**, giữ **0**, ứng chưa hoàn **0**. Sự kiện SAC của giao dịch ghi đúng một lần chuyển 40 đến cửa hàng.
- Quỹ thứ hai góp **100**, đủ duyệt/giữ **40** cho cùng đơn. Sau A trả, B bị lỗi contract **OrderPaid #29**, số dư vẫn **100**; hủy yêu cầu B giải phóng giữ về **0**.
- [Proof công khai](../../infrastructure/stellar/qr-proof.json) và [deployment](../../infrastructure/stellar/fund-deployments/m6-qr-v1.json). Đã chạy lại cùng journal/checkpoint, không góp/chi thêm. Phép từ chối trả trùng kiểm bằng simulation, không phát giao dịch lỗi để trừ phí vô ích. Khóa ví vận hành nằm ngoài repo, không dùng khóa người dùng.

| Kiểm tra | Kết quả |
| --- | --- |
| Rust | 40/40; gồm auth cửa hàng, bất biến, hết hạn, sửa không gia hạn, hai quỹ, rollback và mã ABI |
| Unit | Bản cuối 242/242: FE 128, BE 70, validators 44 |
| PostgreSQL/API | Bản cuối 67/67, schema thử riêng; getter chain, merchant authorization, event replay/paid projection và bỏ lượt ký/gửi đồng thời |
| Browser tái chạy được | `npm run test:e2e --workspace=@tourpay/fe -- qr-payment`: 1 đạt, canvas QR cửa hàng → giải mã ảnh thật → khóa tiền/người nhận → thay QR sai xóa review → quét đơn đã trả có biên nhận. API/RPC trong bài này dùng fixture rõ ràng |
| Browser với dịch vụ thật qua HTTPS | API/PG/RPC thật, quỹ 200, biên nhận đúng hash; đọc PNG và xem lại 40 ở 320/390/1440 px không tràn ngang; adapter chỉ có public key và từ chối ký, cả CREATE_QR_REQUEST và CREATE_ORDER đều PREPARED/chưa broadcast, payload cửa hàng lưu đúng khi không có tripId; reload không tự ký |
| Build/chất lượng | lint, typecheck, build FE/BE, Rust format và Wasm đạt |
| Dữ liệu | Migration thứ 9 chỉ thêm OrderProjection; đã áp dụng, giữ dữ liệu/volume cũ |

Một review độc lập toàn Mốc 6; một đợt sửa, không review lại: mã ABI cũ, mất phản hồi prepare gây khóa ví, QR cũ khi tạo trùng mã, thay QR lỗi giữ review cũ, thiếu test trình duyệt chạy được. Các lỗi có bài kiểm tra tái hiện trước sửa. Kiểm chứng live còn phát hiện SDK bỏ trường Option rỗng trong event; đã sửa decoder, thêm bài RED→GREEN và đối chiếu lại event thật. Giao dịch chưa được gửi không hiện như một receipt on-chain.

## Những điểm nhỏ để lại

1. Nếu paid event đến trước created event, `createdTxHash` trong projection tạm là hash paid và chưa được thay khi created đến sau. Luồng đồng bộ theo thứ tự thường không gặp; biên nhận giao diện dùng `paidTxHash`, không ảnh hưởng chống trả trùng/tiền. Chưa dùng createdTxHash làm chứng cứ tạo đơn.
2. Màn xem lại hiển thị DEMOUSD, chưa mở rộng chi tiết địa chỉ SAC. Backend/contract vẫn đối chiếu đúng SAC đã khóa; địa chỉ có trong proof/deployment.
3. Lịch sử cửa hàng hiện chỉ 20 đơn mới nhất, chưa có phân trang. Đơn cũ vẫn được contract giữ và tra bằng QR/API nếu còn dữ liệu; chưa có ô tìm chính xác trên màn cửa hàng.

## Quyết định và phần cần nghiệm thu

- Dùng contract mới, không nâng cấp/chuyển quỹ cũ: đổi lại phải tạo quỹ mới cho QR. Nếu sai định hướng, cần thiết kế migration riêng, không tự đổi mapping cũ.
- Đơn bất biến, merchant tự ký, không allowlist: chưa xác minh danh tính cửa hàng và muốn sửa phải dùng mã mới. Mốc demo giới hạn Testnet.
- QR theo hạn đơn, không tự mở lại 24 giờ: thao tác duyệt cần hoàn tất trong 15 phút. Nếu chậm phải tạo đơn mới, không gia hạn khoản cũ.
- Hai quỹ có thể giữ tiền cùng đơn; chỉ một quỹ trả được, quỹ còn lại cần hủy/xử lý hết hạn để giải phóng. Không tự hủy thay người tạo.
- ABI lưu hai trường tham chiếu phẳng để tương thích SDK; API giữ một orderRef. ABI cũ không được diễn giải bằng layout v5.
- Đọc Figma overview được, frame QR bị hạn mức: dùng nền tảng Mobile đã chốt; chưa đủ bằng chứng xác nhận pixel từng màn. Không dùng Figma web cũ.
- Camera iPhone thật, chuyển ứng dụng/khôi phục hộp ký Varial và xác nhận người dùng vẫn cần thử thủ công. Kiểm thử máy tính không xác nhận thay thiết bị thật.

**Các mục cần thử đã được chủ dự án xác nhận; kết luận nghiệm thu cuối tài liệu. Mốc 7 chưa bắt đầu.**

## Phản hồi nghiệm thu — thiếu trustline cửa hàng

Ngày 30/11/2026, chủ dự án gặp lỗi mô phỏng khi trả đơn CAFE-001 đã đủ hai lượt duyệt. Diagnostic từ SAC ghi “trustline entry is missing for account”; ví cửa hàng chưa có trustline DEMOUSD. Quỹ vẫn 300, giữ 40, chưa chi. Sau khi chủ dự án ký “Cho phép nhận DEMOUSD”, chủ dự án thanh toán lại cùng yêu cầu và báo thành công. Đối chiếu chain: quỹ 260, giữ 0, request Paid, cửa hàng có 40. [Giao dịch xác nhận](https://stellar.expert/explorer/testnet/tx/c876e2dfb42d47d91a50add95e167b74563fe3a7d6ee700398a59e86da8af51d), ledger 6005105. Không ký hoặc chuyển tiền thay người dùng.

Đã sửa API: khi chính SAC đã cấu hình báo thiếu trustline, hiển thị ví nhận và hướng dẫn cửa hàng ký thêm DEMOUSD thay vì lỗi mô phỏng chung. Không suy diễn mọi lỗi Contract #13 là thiếu trustline. Test tái hiện RED→GREEN; toàn BE 70/70, typecheck/build/lint đạt. Sau bản sửa này, chủ dự án tiếp tục thử các luồng còn lại; kết quả chốt ở cuối tài liệu.

## Phản hồi nghiệm thu — bỏ lượt ký đã từ chối

Chủ dự án báo đã kiểm tra: tạo trùng mã đơn bị chặn; tạo lại cùng request ID bị chặn; tải ảnh QR đọc được đơn; camera được cho phép; hủy sau đủ duyệt giải phóng tiền giữ và cửa hàng không nhận tiền; hết hạn bị chặn và ký giải phóng được; reload giữ dữ liệu, cần kết nối lại ví. Những mục này là báo cáo của chủ dự án, không suy rộng thành mọi trường hợp camera/trình duyệt đã thử.

Vấn đề còn lại: sau Cancel trong ví, lượt chuẩn bị vẫn PREPARED và chặn thao tác đơn khác tới lúc hết hạn. Đã bổ sung **Bỏ lượt ký chưa gửi** ở màn yêu cầu, QR/cửa hàng, ví và quỹ/hoàn ứng. Người dùng có thể chọn tiếp tục lượt cũ hoặc bỏ nó để thao tác đơn khác.

- Bỏ lượt ký là thao tác backend gắn đúng phiên ví và capability của intent. Chỉ PREPARED, chưa broadcast và chưa lưu signed envelope ở server mới được chuyển CANCELLED. Gửi và bỏ dùng cập nhật nguyên tử để chỉ một bên thắng. Lượt đã gửi/PENDING/UNKNOWN tiếp tục đối soát; không bỏ để retry mù.
- Trình duyệt không cho bỏ trong khi đang chờ chữ ký, có chữ ký đã lưu hoặc còn yêu cầu Varial chưa giải quyết. Đóng hộp ký bằng chạm ngoài vẫn theo runbook khôi phục Varial; không đồng nghĩa ví đã từ chối.
- CANCELLED ở đây là **lượt chuẩn bị giao dịch ngoài chuỗi**, không đổi trạng thái đơn, yêu cầu chi, lượt duyệt hoặc tiền giữ trên contract. Giữ payload/unsigned envelope làm dấu vết, bỏ trường hash của lượt không gửi khỏi chỉ mục giao dịch; không hiển thị liên kết explorer như receipt. Backend chặn gửi lại qua intent đã bỏ, kể cả phản hồi muộn. Thao tác này không phải lệnh thu hồi một giao dịch đã lên Stellar.
- Mất phản hồi khi bỏ vẫn giữ cùng intent để đối soát; kết quả PREPARED cũ về muộn không được khôi phục một intent đã CANCELLED.

Phân biệt ba thao tác:

| Thao tác | Tác động |
| --- | --- |
| Bỏ lượt ký chưa gửi | Đóng intent ngoài chuỗi, mở khóa thao tác ví; dữ liệu contract giữ nguyên |
| Ký hủy yêu cầu | Người tạo hủy yêu cầu chi trên contract và giải phóng tiền giữ theo quy tắc |
| Ký giải phóng yêu cầu hết hạn | Đánh dấu yêu cầu chi EXPIRED, giải phóng tiền giữ; không xóa đơn cửa hàng hoặc lịch sử, không cho tái sử dụng mã đơn cũ |

Kiểm tra lại đúng lỗi: chọn một yêu cầu QR còn hạn → Ký duyệt → Cancel trong Varial → **Bỏ lượt ký chưa gửi** → thấy “Đã bỏ lượt ký · Chưa gửi lên Stellar” → chọn yêu cầu QR khác → Ký duyệt. Hộp ký mới phải mở ngay, không chờ lượt cũ hết hạn. Thử reload sau bỏ, dữ liệu quỹ giữ nguyên và lượt cũ không tự gửi.

Kiểm chứng kỹ thuật: 242 unit (FE128/BE70/validators44), 67 PostgreSQL/API; test bỏ/gửi đồng thời, sai actor/token, signed-submit muộn và terminal-state không ghi lùi; hai browser spec đạt, có luồng chính xác từ chối duyệt A → bỏ → ký duyệt B ngay. Browser qua HTTPS với API/PG/RPC thật đã xác nhận PREPARED → CANCELLED, không broadcast, giữ audit và mở CREATE_ORDER mới ngay. Main migration thứ 10 chỉ thêm trạng thái intent; ABI v5 và quỹ hiện có giữ nguyên. Chủ dự án đã thử lại bằng quỹ đang dùng và xác nhận luồng sửa chạy đúng; cho phép chốt commit Mốc 6.

## Kết luận nghiệm thu ngày 30/11/2026

Chủ dự án xác nhận “tôi đã test xong thì luồng trên chạy đúng rồi” đối với từ chối ký A → bỏ lượt ký chưa gửi → thao tác/ký B ngay, sau các luồng QR/thanh toán/hủy/hết hạn đã báo đạt. Chủ dự án hỏi chốt commit Mốc 6; đây là xác nhận nghiệm thu và cho phép tạo commit trên nhánh hiện tại. TP13–TP14 hoàn tất trong phạm vi demo đã chốt. Không suy rộng thành đã thử mọi tổ hợp trình duyệt/phiên bản ví hoặc mọi trường hợp biên. Ba mục nhỏ để lại và giới hạn Figma ở trên tiếp tục được ghi nhận.

Chỉ chốt Mốc 6; giữ nguyên workspace và dịch vụ đang phục vụ thử. Chưa tự push, merge hoặc triển khai Mốc 7.

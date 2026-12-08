# TourPay — thiết kế đa tiền tệ và nạp/rút mô phỏng

Ngày: 07/12/2026. Baseline: `master` tại `c6d2b2b`.

**Trạng thái 07/12/2026:** chủ dự án đã ra lệnh bắt đầu và duyệt UI0. Phần nền tảng đang triển khai, chưa nghiệm thu hoặc deploy. Chủ dự án đã chọn contract mới ABI7 cho hash FX của Order; [phụ lục](../plans/2026-12-07-order-fx-contract.md) thay thế mọi chỉ dẫn Memo.hash/giữ nguyên ABI tuyệt đối trong tài liệu gốc. Các phương thức và dữ liệu ABI6 cũ được giữ tương thích.

## 1. Mục tiêu và phạm vi

Hai phần nối tiếp nhau: (A) nhập và báo cáo chi tiêu VND/THB trong khi thanh toán/quyết toán vẫn bằng USDC Testnet; (B) mô phỏng tiền ngân hàng/tiền mặt đi vào và ra ví USDC Testnet. Tiếp tục dùng FE Next.js/PWA, BE NestJS, Prisma/PostgreSQL và các ví hiện có.

- Không kết nối ngân hàng/MoneyGram thật, không dùng Mainnet hoặc tiền thật.
- Không phát hành token VND/THB, không tự mint USDC, không ghi số dư blockchain từ số dư giả lập.
- Giữ nguyên contract/ABI6 đang dùng, QR payload v1 và các quy tắc quỹ đã nghiệm thu. Contract ABI7 triển khai ở địa chỉ mới bổ sung hash FX cho Order theo phụ lục đã được chủ dự án chọn; DEMOUSD cũ giữ nguyên.
- Không tự dùng lại các tỷ giá này cho lịch sử cũ chưa có snapshot. Không đổi tài sản hoặc nội dung yêu cầu cũ.
- Passkey, live FX feed, push notification, swap on-chain, Redis/BullMQ, fiat chargeback và refund USDC tự động nằm ngoài phạm vi.

Đây là cách làm do người lập kế hoạch đề xuất trong các điểm chưa được chủ dự án quy định chi tiết, đã được lưu cùng kế hoạch. Các giá trị giới hạn, cách ký dự trữ và mức cấp số dư mô phỏng dưới đây là baseline triển khai; chủ dự án có thể điều chỉnh trước khi bắt đầu.

## 2. Phương án và lựa chọn đề xuất

| Phương án | Đánh đổi | Kết luận |
| --- | --- | --- |
| Giả lập cả VND/THB và số USDC trong DB | Dễ làm nhưng không nối được với ví/quỹ USDC đang chạy thật trên Testnet | Không chọn |
| Sổ tiền pháp định giả lập + chuyển USDC Testnet thật, ký dự trữ bằng tiến trình CLI cục bộ | Giữ nguyên trải nghiệm ví; cần bật tiến trình vận hành trên máy dự án khi thử nạp | **Đề xuất chọn** |
| Nhúng khóa dự trữ vào BE/container hoặc tích hợp đối tác thật ngay | Tăng quyền của API, thay phạm vi triển khai và vận hành | Không chọn cho bản này |

Phần B dùng một tiến trình CLI cục bộ do chủ máy chủ động khởi động, ký bằng alias Stellar CLI sẵn có. Không có private key trong FE, BE Docker, API, repo hoặc tài liệu. Khóa ví người dùng luôn nằm trong ví của họ. Giữ 5 container hiện tại; worker cục bộ là một tiến trình bổ sung khi chạy demo, không tự cài service hoặc mở cửa sổ mới.

Nếu worker chưa chạy, giao dịch nạp hiển thị `Chờ ví dự trữ xử lý`. Không báo nạp thành công trước khi token tới ví. Có lệnh `--once` để xử lý một lượt và chế độ `watch` khởi chạy thủ công để thử luồng liên tục.

## 3. Những gì đã có và ràng buộc kỹ thuật

- `packages/validators/src/money.ts` lưu 7 chữ số atomic nhưng bắt buộc bước nghiệp vụ **0,01 USDC = 100000 atomic**. Không mở rộng thành 7 số lẻ cho người dùng trong thay đổi này.
- `splitEven` chia theo cent; giữ nguyên kết quả tổng phần chi và thứ tự thành viên.
- `TransactionIntentsService` xác minh cùng XDR đã chuẩn bị, một giao dịch mở mỗi ví, đối chiếu trạng thái và không tạo khoản mới khi kết quả chưa rõ. Phải dùng lại các bảo vệ này.
- Bước Soroban record → assemble → enforce → assemble trước ký và preflight không sửa chữ ký phải giữ nguyên.
- `DirectRequestInput.memo` tối đa 280 byte UTF-8; Order không có trường memo riêng. Đây là lý do thiết kế ràng buộc snapshot khác nhau giữa request và order.
- `TransactionIntent.actionInput` hiện chưa lưu cho mọi action không gắn trip; các action ramp mới phải lưu payload đầy đủ và có kiểm thử hồi quy.

## 4. Tiền, tỷ giá và làm tròn

### 4.1 Đơn vị

- `Currency = 'USDC' | 'VND' | 'THB'`. VND có 0 số lẻ, THB có 2 số lẻ, USDC trong nghiệp vụ có 2 số lẻ.
- Phạm vi release đầu vẫn VND/THB để nghiệm thu có giới hạn; USDC là tài sản thanh toán gốc. Danh mục tiền địa phương dùng một registry chung (code, tên, số lẻ minor, locale, enabled), FE lấy lựa chọn từ API thay vì viết dropdown riêng ở từng màn. EUR/JPY/SGD là ví dụ mở rộng sau, chưa bật hoặc giả vờ có tỷ giá trong release này. Khi bổ sung phải thêm metadata/rate policy, cập nhật enum/migration additive nếu cần và tests; không thiết kế lại luồng tiền. Không cho user tự nhập mã tiền bất kỳ hoặc sửa rate. Thêm currency không tự cấp starter balance hay sửa snapshot lịch sử.
- API dùng chuỗi số nguyên canonical: `localMinor`, `usdcAtomic`. Không dùng floating-point hoặc `Number` cho phép tính tiền/tỷ giá.
- Số tiền USDC đầu ra luôn được kiểm tra bởi `parseAtomicAmount`, dương, đúng giới hạn hiện tại. Local minor không vượt số nguyên signed 64-bit; input tối đa 20 ký tự và parser từ chối vượt giới hạn.

### 4.2 Bộ tỷ giá giả định `DEMO-FX-1`

`VND = 25000/1 VND trên 1 USDC`; `THB = 35/1 THB trên 1 USDC`. Đây là dữ liệu giả định, không phải tỷ giá thị trường. Phí dịch vụ mô phỏng bằng 0; phí mạng XLM được hiển thị riêng và trả bởi ví nguồn giao dịch.

Tỷ giá lưu thành tử/mẫu số nguyên dương, bản chính sách bất biến, gồm cả hai tỷ giá để tái lập báo cáo quy đổi chéo. Phiên bản mới chỉ do operator thêm có chủ đích; không sửa bản đã được quote tham chiếu, không có UI sửa tỷ giá công khai trong v1.

Với `M = 10^currencyDecimals`, `N/D = local trên 1 USDC`, số cent USDC tương đương là `localMinor * D * 100 / (M * N)`.

| Mục đích | Làm tròn | Ví dụ |
| --- | --- | --- |
| Khoản chi địa phương → USDC trả cửa hàng/hoàn ứng | Lên cent USDC kế tiếp | 105 THB → 3,00 USDC; 1 THB → 0,03 USDC |
| Nạp tiền mô phỏng → USDC cấp từ dự trữ | Xuống cent USDC | 125000 VND → 5,00 USDC; 251 VND → 0,01 USDC |
| Rút USDC → tiền địa phương mô phỏng | Xuống đơn vị minor địa phương | 4 USDC → 100000 VND hoặc 140,00 THB |

Quote phải ghi chiều làm tròn và phần chênh có thể tái tính; UI hiển thị quy tắc làm tròn trước xác nhận. Nếu đầu ra sau làm tròn bằng 0 thì từ chối và báo mức tối thiểu. Không coi chênh làm tròn là phí ẩn hoặc tự trả lại bằng giao dịch khác.

### 4.3 Quote và tỷ giá lịch sử

Quote chưa được dùng có TTL **300 giây**, theo thời gian BE. Quote bất biến, có owner, purpose, network, asset, input, output, rate policy, rounding và context.

POST binding chỉ tạo bản xem lại DRAFT với expiresAt bằng quote; chưa khóa tỷ giá vô thời hạn. Lần prepare intent đầu tiên (hoặc accept ramp) phải còn hạn và atomically gắn quote/binding vào đúng clientRequestId/operation. Sau đó retry cùng attempt dùng snapshot đã chấp nhận, không kiểm lại TTL quote ở submit. Binding DRAFT quá hạn không được chuẩn bị; attempt hết hạn/chắc chắn thất bại muốn bắt đầu mới cần quote/binding và bước xem lại mới.

Một khi quote được gắn vào attempt/request/order/ramp hợp lệ trước hạn, dùng nguyên snapshot cho attempt đó. Hạn quote không thay hạn 24 giờ của request, 15 phút của QR hoặc time bound của giao dịch. Đổi số tiền/tiền tệ/tỷ giá/người nhận/phần chia là nội dung mới, phải xem lại và ký/duyệt lại theo version.

Quote cho legacy DEMOUSD bị từ chối. Khoản chi USDC thuần không cần FX và tiếp tục dùng luồng cũ.

## 5. Ràng buộc FX với nội dung đã ký

### 5.1 Request trực tiếp và hoàn ứng

`FxBinding` chứa quote, scope (network/contract/fund/request/version), creator, recipient, atomic amount, allocations và mô tả gốc. Digest là SHA-256 của canonical JSON (key sort, chuỗi tiền canonical, mảng giữ đúng thứ tự được ký).

BE tạo memo chính thức: `userMemo + '\n[FX1:' + digestHex + ']'`. Marker dài 70 byte và newline 1 byte; mô tả người dùng tối đa **209 byte UTF-8** khi có FX; request không FX vẫn 280 byte. Không cho mô tả người dùng giả mạo marker reserved.

`PrepareIntentInput.fxBindingId?` nằm ngoài `ChainAction.input`. Khi chuẩn bị, BE xác minh binding của đúng owner/context và so khớp toàn bộ action với bản xem lại; payloadHash và intent lưu cả binding ID. Không âm thầm thay nội dung sau khi người dùng xem lại. Khi đọc, chỉ hiển thị metadata đã khớp digest trong memo on-chain và phiên bản request.

Thiếu/hỏng binding: vẫn đọc được sự thật USDC trên chain nhưng báo `Chưa xác minh được thông tin quy đổi`; không dựng lại tỷ giá cũ từ cấu hình hiện tại. API chặn approve/execute cho request có marker FX mà snapshot không xác minh được, **cả tại prepare và trước submit**; hủy/giải phóng hết hạn vẫn hoạt động theo quyền cũ. Quote hết hạn sau khi đã gắn không làm binding mất hiệu lực. Điều này không thay quy tắc của contract hoặc tuyên bố contract lưu/kiểm chứng VND/THB.

Cho phép revise một yêu cầu FX thành USDC thuần như một sửa đổi rõ ràng: xem lại nội dung mới, bỏ marker ở **phiên bản mới**, reset approvals/giữ tiền như quy tắc revise hiện có; binding phiên bản cũ không xóa hoặc ghi đè. Không cho âm thầm mất marker ở cùng version. Target version = 1 khi create, expectedVersion+1 khi revise.

### 5.2 Order QR

Giữ QR payload v1 và số USDC on-chain làm nguồn quyết định. Order binding lưu merchant/contract/orderId/amount và FX snapshot; dùng **create_order_fx(..., fx_hash=digest)** trên ABI7 để mã xác minh nằm trong tham số contract được ví ký. Getter order_fx_hash trả mã bất biến; đối chiếu cùng phạm vi/amount/snapshot và intent tạo đơn thành công, đúng creation hash khi gắn OrderProjection. Không dùng transaction memo với Soroban và không suy đoán từ DB orderId đơn thuần.

Khách quét QR được API trả snapshot đã xác minh. Khi tạo QR request, BE tạo binding mới thuộc requester từ snapshot Order đã xác minh, không yêu cầu khách sở hữu hoặc dùng lại quote của merchant; không kiểm TTL quote cũ đã đóng băng thành Order. Sao chép rate/tiền gốc/USDC sang request binding và marker mới; không lấy tỷ giá mới hoặc cho sửa số USDC của Order. Không có metadata FX ở QR cũ thì hiển thị USDC như trước. QR ngoại tuyến không có metadata thì không khẳng định có số tiền địa phương.

Hoàn ứng giữ nguyên hash tệp hóa đơn; không thay proofHash bằng hash FX. Marker request ràng buộc FX bổ sung.

## 6. Tài khoản fiat mô phỏng và danh tính

`FiatAccount` theo user + currency (VND/THB), `FiatJournal` theo businessKey bất biến, `FiatPosting` là bút toán signed minor. Mỗi journal cân đối 0 theo **từng loại tiền**, có tài khoản đối ứng hệ thống, không cộng VND với THB. Số dư khả dụng = booked - active holds; cả hai suy ra/đối soát với sổ, không sửa số dư trực tiếp.

FiatAccount có đúng một trong ownerUserId hoặc systemCode (`TREASURY`/`CLEARING`); unique user/currency và systemCode/currency bằng index riêng. Chỉ tài khoản hệ thống được âm để làm đối ứng cấp tiền mô phỏng; tài khoản user không được booked/available âm. Starter grant: debit TREASURY, credit user; nạp: debit user, credit CLEARING; rút: debit CLEARING, credit user. Các số dư cache được đối soát với postings/holds, không là nguồn để sửa sổ gốc.

- Chỉ ví trong allowlist demo được dùng phần nạp/rút. Operator thêm địa chỉ qua CLI; mặc định tắt/deny nếu chưa cấu hình.
- Đề xuất cấp một lần **500000 VND và 1000,00 THB** mỗi ví được cho phép; THB giúp thử chiều THB → USDC. Grant có businessKey duy nhất theo user/currency; đăng nhập lại không cấp lại. Không có endpoint reset/grant tiền tùy ý cho người dùng.
- Dự trữ không được đồng thời là người dùng ramp. Merchant có thể dùng tài khoản ramp riêng theo allowlist.
- Mọi read/mutation của user đi qua SessionGuard + ExpectedWalletGuard, same-origin và kiểm tra ownership. Không nhận userId/actor tùy ý từ client làm quyền.
- Dữ liệu fiat giả lập ở PostgreSQL, không hiển thị thành token VND/THB trong Varial. Trong UI luôn có nhãn `Mô phỏng — không phải tiền thật`.

## 7. Luồng nạp/rút và trạng thái

### 7.1 Nạp

User lấy quote BANK hoặc MONEYGRAM mô phỏng, giới hạn **tối đa 5 USDC/operation**. Chấp nhận quote còn hạn và idempotency key để giữ số fiat, giữ phần USDC dự trữ tương ứng, tạo ramp. Hai loại giữ được tạo trong transaction DB; thiếu fiat/USDC khả dụng thì không chấp nhận nạp.

`AWAITING_OPERATOR` → operator mô phỏng nhà cung cấp chấp nhận → dựng/ký/lưu attempt → `USDC_PENDING` hoặc `USDC_UNKNOWN` → xác nhận chain → ghi nợ fiat đã giữ và `COMPLETED` trong một DB transaction. Tiền nạp không yêu cầu người dùng ký chi USDC; ví dự trữ ký.

Nút operator/scenario giả lập thất bại chỉ có hiệu lực trước khi có attempt có thể broadcast. Worker claim và cancel cùng compare-and-set từ AWAITING_OPERATOR, lock cùng ramp/reserve/fiat rows: cancel chỉ thắng nếu chưa claim; worker thắng chuyển PROCESSING thì cancel bị chặn cho tới đối soát. Nạp bị hủy hoặc chứng minh thất bại trước chuyển token: giải phóng cả hai khoản giữ. Không giải phóng vì timeout hoặc RPC NOT_FOUND đơn thuần. Khi worker tắt thì giữ trạng thái chờ, user được cancel nếu thực sự chưa có attempt.

### 7.2 Rút

Tối đa **20 USDC/operation**, tối thiểu 0,01 USDC và phải tạo ít nhất 1 minor fiat. Chỉ rút từ ví cá nhân, không phải từ contract quỹ. Quote được chấp nhận tạo `AWAITING_SIGNATURE`; người dùng ký action `RAMP_WITHDRAW` chuyển đúng amount USDC tới reserve đã pin.

`AWAITING_SIGNATURE` → `USDC_PENDING/USDC_UNKNOWN` → xác nhận chain → BANK: `PAYOUT_PENDING` → ghi có fiat và `COMPLETED`; MONEYGRAM: `CASH_READY` → user bấm `Giả lập đã nhận tiền` → ghi có fiat và `COMPLETED`. Phiếu nhận có tiền tố `DEMO-MG-`, không phải mã MoneyGram thật. BANK retry chỉ thử bút toán fiat còn thiếu, không chuyển lại USDC.

Payout giả lập lỗi sau khi USDC đã nhận: giữ `PAYOUT_RETRY` để xử lý tiếp đúng operation. Không đánh dấu toàn bộ giao dịch thất bại, không tự chuyển hoàn USDC; refund USDC tự động ngoài scope. Cancel ví/abandon trước gửi không cộng fiat. Khi đã có prepared envelope, ramp dùng CANCEL_REQUESTED cho tới hết hạn + chứng minh không bao gồm; vẫn lưu expected hash trong ramp attempt, dù generic intent được abandon. Nếu người dùng tự gửi envelope đó bên ngoài app và chain xác nhận, reconcile nhận diện đúng transfer và thực hiện fiat effect một lần; không bỏ qua vì intent đã CANCELLED. Trước khi có envelope, cancel có thể kết thúc ngay. Với UNKNOWN phải tiếp tục đối soát cùng hash, không được tạo attempt mới để né trạng thái chưa rõ.

`RampTransitionCoordinator` sở hữu chuyển trạng thái: liên kết TransactionIntent ↔ RampOperation ↔ attempt, CAS broadcast/cancel và ghi sổ. Với receipt đã xác minh, cập nhật trạng thái intent/ramp/hold/fiat journal trong **cùng một DB transaction**; không để reconciler generic ghi SUCCESS riêng rồi bỏ sót fiat. Reconcile các ramp đã cancel-requested có job riêng và không bị short-circuit terminal-state của generic intent. Không nhận withdrawal mới cho cùng user khi withdrawal trước vẫn UNKNOWN/CANCEL_REQUESTED.

### 7.3 Xác minh chuyển tiền

Nạp dùng classic USDC payment source=reserve, destination=user; rút source=user, destination=reserve; asset pin đúng Circle USDC Testnet; một payment operation, memo hash xác định bởi ramp/attempt. Hạn giao dịch 180 giây; cap phí vận hành **0,01 XLM** mỗi attempt; giao dịch thông thường dùng base fee hiện có.

Rút qua TransactionFlow, validation và signed-envelope guard hiện có; binding ramp phải được authorize trước prepare và trước submit. Nạp có `RampTransferAttempt` riêng cho operator, lưu unsigned XDR/hash/source/sequence/expiry, signed XDR riêng tư trước broadcast. Không dùng shortcut `submitOnce` hiện tại để bỏ qua journal mới hoặc tự dựng giao dịch khác khi timeout.

Xác nhận thành công phải kiểm tra hash/envelope, network, source, destination, asset, amount, memo và ledger; không tin client callback/hash không thuộc attempt. Receipt adapter đọc RPC getTransaction envelope/result/ledger trước, dùng Horizon transaction + operations khi ngoài RPC retention; kiểm tra successful và envelope hash trùng attempt. Lưu bằng chứng canonical (envelope/result XDR, ledger/close time, digest, nguồn) ngoài DB và trong DB, không dùng Soroban event projector để đoán classic payment.

Đơn giản hóa v1: một RampOperation tối đa **một prepared transfer attempt**. Broadcast retry/restart luôn cùng hash/envelope. Khi transfer FAILED chắc chắn hoặc PROVEN_ABSENT, operation kết thúc FAILED (hoặc CANCELLED nếu đang cancel), giải phóng các hold còn lại. Muốn thử lại phải chủ động tạo operation mới với quote/xem lại mới, không tự giữ nguyên operation rồi ký một giao dịch thay thế. Lỗi trước khi có prepared attempt có thể xử lý lại bước chuẩn bị mà chưa có giao dịch mới trên mạng.

NOT_FOUND không phải proof. Proof không bao gồm cần cửa sổ lịch sử đã xác minh bao trùm từ createdAt−60s đến maxTime+30s sau khi maxTime qua, cùng hash không có trong cửa sổ; nếu endpoint không cung cấp/không chứng minh được coverage thì giữ UNKNOWN. Khởi động lại tiếp tục cùng journal/attempt. Lỗi trước ký hoặc FAILED chắc chắn mới cho retry; một lỗi mạng/HTTP 404 không đủ. CLI signer phải trả **cùng transaction body/hash** đã chuẩn bị và chữ ký reserve hợp lệ trước khi ghi sealed attempt; không chấp nhận đổi fee/source/memo/operation.

### 7.4 Đồng thời, khóa và số dư dự trữ

- DB serializable/row lock, retry tối đa 3 lần cho serialization conflict; không giữ DB transaction trong lúc gọi RPC/ký CLI.
- Reserve observation đọc classic USDC trustline qua RPC getLedgerEntries, lấy latestLedger, spendable=balance−selling liabilities và cờ authorization; không dùng last_modified_ledger của account làm snapshot ledger. Lưu observation tối đa 10 giây + confirmed-outgoing ledger watermark; observation cũ hơn watermark bị từ chối.
- Khả dụng bảo thủ = observed spendable − tổng reservation nạp chưa final. Không nhận nạp mới khi reserve có attempt đã claim/ký/gửi chưa đối soát; quote vẫn có thể xem, accept trả RESERVE_RECONCILING. Trước mỗi dispatch phải lấy observation mới, xác minh đủ cho tất cả reservation chưa final. Balance đã phản ánh outgoing nhưng reservation chưa final có thể tạm bị trừ thêm; finalize trước rồi đọc snapshot mới thay vì cấp dư.
- Khi finalize outgoing, ghi lastConfirmedOutgoingLedger và giải phóng reservation cùng transaction, vô hiệu hóa cache; trước accept/dispatch tiếp theo phải có observation mới với ledger >= watermark. Mỗi accept CAS observation generation/reserve revision để không dùng kết quả fetch đã bị một finalization khác làm cũ. Hai nạp đồng thời không dùng cùng phần khả dụng. Incoming rút chỉ tính khi ledger snapshot mới đã bao gồm transfer xác nhận.
- Worker dùng cùng `withOperatorLock(keyDirectory, ...)` như các CLI hiện có, một payment đang có thể broadcast cho reserve tại một thời điểm. Không chạy operator khác dùng cùng khóa song song. Lock/lease lỗi dừng an toàn; không xóa lock tự động khi chưa đối chiếu PID/journal.
- Mỗi clientRequestId idempotent theo owner + payload; mỗi fiat effect có businessKey unique; hash chuyển tiền unique theo network. V1 một attempt/ramp và một active source-reserve attempt; lịch sử thử lại thể hiện bằng operation mới sau proof cuối, không ghi đè operation cũ. Retry broadcast không trả hai lần.
- Balance/sequence thay đổi ngoài dự kiến: dừng gửi, đọc lại và đối soát. Không coi DB reservation là cách khóa được ví reserve trên blockchain.

## 8. Dữ liệu và giao diện mới

Models thêm: `FxRatePolicy`, `FxQuote`, `FxBinding`, `SimulationAccess`, `FiatAccount`, `FiatHold`, `FiatJournal`, `FiatPosting`, `RampOperation`, `RampTransferAttempt`. Migration additive; không backfill giả tỷ giá cho lịch sử cũ. `TransactionIntent` thêm liên kết FX/ramp cần thiết, lưu actionInput cho action mới. Trạng thái/currency canonical có enum/check constraint và unique/index rõ ràng trong migration.

Phần B bổ sung `ReserveState` (observation/generation/watermark) và `ReserveReservation`; kiểu signed posting Decimal(39,0), tài khoản fiat minor bị chặn trong signed i64. Đặt unique rampId trên attempt cho v1 và partial unique cho một active source-reserve attempt.

Màn hình:

1. Bộ nhập tiền tệ USDC/VND/THB + bản xem lại tỷ giá/làm tròn trong tạo yêu cầu, hoàn ứng và tạo Order.
2. Chi tiết duyệt/biên nhận hiển thị tiền gốc, USDC chốt, tỷ giá giả định, nguồn/phiên bản và độ tin cậy metadata.
3. Báo cáo giữ USDC làm tổng chính; nhóm số gốc theo currency. Giá trị tương đương VND/THB ghi rõ tỷ giá lịch sử hay ước tính hiện tại; không trộn hai nguồn trong cùng tổng.
4. Ví cá nhân: thẻ USDC/XLM riêng; thẻ VND/THB `Tài khoản mô phỏng` riêng; nút Nạp/Rút khi được allowlist và feature enabled.
5. `/wallet/ramps` danh sách, form quote/review và `/wallet/ramps/[id]` theo dõi/biên nhận/cash pickup giả lập. Đổi ví xóa context form/quote riêng và không ký thay ví khác.
6. Thiết kế lại `/profile`: phần đầu tên hiển thị, địa chỉ ví rút gọn + copy/xem đầy đủ, trạng thái phiên và mạng Testnet; phần số dư USDC cá nhân và XLM phí mạng; phần tài khoản VND/THB mô phỏng hiển thị riêng booked/held/available sau phần B. Có thao tác làm mới, thời điểm cập nhật và link Nạp/Rút/Lịch sử/Chuyến đi/Cài đặt theo feature availability. Không cộng tiền giả lập với USDC thật trên Testnet hoặc tài sản trong quỹ thành một tổng tài sản; phần tiền đã góp vẫn xem theo chuyến đi. Không thêm avatar upload, KYC, tài khoản ngân hàng thật hoặc quyền ký mới trong lần sửa UI này.

Hồ sơ dùng dữ liệu profile, balance và simulated-money API hiện có/dự kiến, cache theo đúng wallet/session, loading/error/stale riêng từng phần. Không biến lỗi đọc thành số dư 0. Balance USDC/XLM on-chain hiển thị tới 7 số lẻ có ý nghĩa (bỏ số 0 cuối) bằng formatter riêng; không đưa balance qua parser nghiệp vụ 0,01 USDC và làm mất số lẻ. Thẻ fiat giữ VND 0 / THB 2 số lẻ. Số dư mô phỏng có nhãn rõ; không nhầm với tiền VND/THB trong Varial.

Giữ lavender B, responsive 320/390/768/1440 px, PWA Safari/iPhone và ví extension. Đọc `fe/AGENTS.md` và tài liệu Next phiên bản cài đặt trước sửa FE. Không thêm container công khai, không công khai reserve identity/private API.

## 9. API dự kiến

- `GET /v1/fx/policy` → policy demo hiện tại.
- `POST /v1/fx/quotes` → quote owner-bound; purpose `SPEND | DEPOSIT | WITHDRAW`; input localMinor cho SPEND/DEPOSIT, usdcAtomic cho WITHDRAW.
- `POST /v1/fx/bindings` → xem lại và đóng băng metadata cho request/order; trả bound action/memo và digest; không gửi chain.
- `GET /v1/simulated-money/accounts` → số dư booked/held/available theo currency của user.
- `GET /v1/ramps/config`, `GET /v1/ramps`, `GET /v1/ramps/:id` → cấu hình công khai không secret và operation riêng của user.
- `POST /v1/ramps` → chấp nhận quote/idempotency key, không tin amount/recipient do client khai thêm.
- `POST /v1/ramps/:id/cancel`, `POST /v1/ramps/:id/reconcile`, `POST /v1/ramps/:id/claim-demo-cash` → kiểm tra owner và state; reconcile không tự tạo transfer mới.
- Prepare/submit chữ ký rút dùng `/v1/transaction-intents` hiện có, action `RAMP_WITHDRAW`, optional liên kết ramp được verify.

Operator truy cập DB local qua CLI; không thêm API operator công khai. Các scenario provider `SUCCESS | REJECT_BEFORE_TRANSFER | DELAY_PAYOUT` chỉ đổi bằng CLI operator, không client callback tùy ý.

## 10. Chạy và chuẩn bị demo

Chuẩn bị sau khi được yêu cầu triển khai: xác minh reserve Testnet/XLM/USDC trustline, tự xin USDC từ faucet nếu thiếu, chọn A/B/C/merchant cho allowlist, seed fiat một lần và bật simulation có chủ đích. Kiểm tra trustline người nhận trước nạp; ví user tự ký trustline qua luồng sẵn có.

CLI đề xuất `npm run demo:ramps -- inspect`, `allowlist add <G...>`, `grant <G...>`, `run --once`, `watch`, `scenario <rampId> <name>`, `reconcile <rampId>`. Run/watch mặc định dry-run; chỉ gửi khi chủ máy thêm `--execute`. Không chạy các lệnh này trong giai đoạn lập kế hoạch. Local env giữ alias/keyDirectory; BE chỉ giữ public reserve address và simulation configuration. Worker đọc cùng DB qua URL local, không đưa database URL/khóa lên UI hoặc log.

### Journal độc lập và khôi phục

Ngoài DB, có `SimulationRecoveryJournal` tại `.local/simulation-journal` trên máy chủ, bind mount riêng vào BE; không mount thư mục khóa CLI. Ghi immutable event files bằng exclusive-create/atomic rename + fsync, businessKey xác định, checksum và quan hệ parent event; không có hai event khác nội dung dùng cùng key. Journal chứa wallet/user mapping, grant/fiat effects, quote snapshot, ramp, holds, cancel/claim và toàn bộ attempts/receipts cần replay. Signed XDR là dữ liệu riêng tư, không log/UI/Git. Mỗi irreversible broadcast hoặc fiat final effect cần event durable trước thực hiện; DB effects cùng key idempotent, file tồn tại nhưng DB chưa commit phải được reconcile, không tự gửi.

Khôi phục DB cũ luôn pause nạp/rút/worker. So sánh checkpoint backup với journal còn mới hơn; lệnh recovery dựng một DB/schema phục hồi **mới**, replay business events/unique keys và tra chain cho mọi sealed attempt trước bật lại. File event staged không có DB commit chỉ được áp lại theo proof và state machine, không coi file tự nó chứng minh chuyển tiền. Never overwrite journal mới bằng bản backup cũ. Thiếu full journal hoặc chain evidence: vẫn giữ mode paused, xuất danh sách cần xử lý thủ công; không hứa tái dựng quote/fiat chỉ từ hash memo. Ledger account/grant/op IDs cùng businessKey giúp replay không cấp starter balance hay payout lần hai.

## 11. Nghiệm thu theo giai đoạn

| Gate | Nội dung giao được | Điều kiện người dùng nghiệm thu |
| --- | --- | --- |
| UI0 | Mẫu màn hình/flow trước triển khai | Duyệt mẫu mobile/desktop cho nhập tiền, xem lại FX, **Hồ sơ mới**, ví mô phỏng, nạp/rút và trạng thái; tiếp tục lavender B |
| A1 | Tỷ giá, phép tính, quote và metadata binding | 105 THB → 3 USDC; 1 THB → 0,03; số nhập sai/hết hạn bị chặn, ký đúng snapshot |
| A2 | Tạo chi/Order/hoàn ứng và báo cáo đa tiền tệ | QR/duyệt lại phiên bản/receipt/lịch sử đúng; DEMOUSD và USDC cũ không bị gắn tỷ giá giả |
| B1 | Sổ fiat, cấu hình dự trữ, luồng nạp | Ba ví nạp 125000 VND → 5 USDC/ví, không trừ tiền hoặc cấp token hai lần |
| B2 | Rút BANK/MONEYGRAM, phục hồi và PWA | 4 USDC → 100000 VND; 3 USDC → 105 THB; Cancel/timeout/restart không cộng fiat lặp |
| C | Vòng demo tích hợp và bàn giao | Pool 20 → 5 → 17 → 20; quỹ 15 → 12 → 0; account fiat cân đối và tất cả hash đối chiếu được |

Sau từng gate: báo kết quả + hướng dẫn chạy thử; chờ chủ dự án nghiệm thu trước commit/chuyển phần tiếp theo. Không tự push/merge hoặc xóa nhánh. Khi thực thi mới chọn nhánh làm việc với chủ dự án; bước lập kế hoạch không tạo nhánh.

## 12. Tiêu chí hoàn thành và giới hạn vận hành

- Không ghi COMPLETED chỉ từ UI/mock bank; các chuyển USDC phải có xác nhận Stellar đúng nội dung. User không sở hữu nguồn tiền dự trữ hoặc quyền operator.
- Không thể double-spend fiat/reserve bởi hai tab, hai user hoặc hai worker. Mất mạng, đổi ví, ký muộn, quote hết hạn, thiếu trustline/XLM/USDC đều có trạng thái khôi phục rõ.
- Duyệt vẫn 2 người khác creator; thay snapshot làm version mới; quỹ/settlement dùng đúng USDC đã ký. Các giới hạn TTL/storage/retention hiện có tiếp tục được công bố.
- Backup/restore bao gồm policy/quotes/bindings/sổ fiat/ramps/attempt. Restore DB không được bật worker gửi tiền ngay: reconcile tất cả attempt sau điểm backup trước mở lại nạp/rút; token Testnet đã gửi không bị đảo ngược bởi restore DB.
- Không có lệnh reset public DB/volume để chạy lại test; không reset tiền giả để che chênh lệch. Test database dùng schema riêng như hiện tại.
- Chạy kiểm tra tuần tự, Node heap giới hạn 512 MB khi phù hợp, Vitest `--maxWorkers=1`; build Docker BE rồi FE, không cùng lúc để tránh tái diễn thiếu bộ nhớ.
- Chưa được coi là tích hợp MoneyGram/ngân hàng thật, đổi ngoại tệ thật hoặc hệ thống sẵn sàng Mainnet.

## 13. Kế hoạch triển khai liên quan

- [A — đa tiền tệ](../plans/2026-12-07-multicurrency.md)
- [B — nạp/rút mô phỏng](../plans/2026-12-07-simulated-ramps.md)

Các lựa chọn cần giữ rõ khi thực thi: CLI signer bổ sung, seed VND/THB, allowlist, giới hạn 5/20 USDC và quy tắc làm tròn. Chốt tài liệu không đồng nghĩa các chức năng đã được triển khai hoặc nghiệm thu. Chủ dự án đã ra lệnh bắt đầu và duyệt UI0; triển khai theo từng gate nghiệm thu, chưa tự commit hoặc kích hoạt bản đang phát triển.

## 14. Rà soát tài liệu

Đã có một lượt builder check độc lập chỉ đọc tài liệu/code. Năm điểm quan trọng được bổ sung: journal ngoài DB để đối soát backup cũ; proof classic payment khác Soroban events; điều phối cancel/intent/ramp/fiat nguyên tử; reserve observation có ledger/watermark và cách trừ bảo thủ; kiểm FX ở submit, revise và sao chép snapshot QR khác owner. Tự rà soát tiếp đã chốt hệ thống tài khoản đối ứng và giới hạn một prepared transfer attempt/ramp cho v1 để giảm rủi ro retry. Đây là rà soát thiết kế, chưa phải kiểm thử của chức năng đã triển khai.

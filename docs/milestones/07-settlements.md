# Mốc 7 — Quyết toán và đóng quỹ

TP15–TP16 đã được chủ dự án nghiệm thu ngày 01/12/2026 sau khi xác nhận cả luồng hoàn đều và luồng có người nộp thiếu hoạt động đúng trên ví trình duyệt. Đủ điều kiện chốt commit Mốc 7; chưa bắt đầu Mốc 8.

## Những gì đã làm

- Trưởng nhóm xem bảng rồi ký lập một phương án bất biến. Chỉ lập sau khi tất cả yêu cầu chi đã kết thúc, tiền giữ bằng 0 và ứng trước đã được hoàn đủ. Yêu cầu hết hạn vẫn phải được ký giải phóng.
- Khi quyết toán, contract khóa góp tiền, thay thành viên, tạo/sửa/duyệt/thực hiện chi mới. Vẫn xem được lịch sử yêu cầu và hóa đơn tới khi đóng quỹ.
- Bảng hiện đóng góp, phần chịu chi, hoàn ứng đã nhận, số ròng, khoản nộp bù/hoàn quỹ và trạng thái từng người. **Số ròng = đóng góp − phần chi**. Hoàn ứng đã nhận hiển thị riêng, không cộng thêm vào số ròng.
- Tất cả thành viên, kể cả trưởng nhóm, ký cùng phương án số 1. Chưa đủ xác nhận thì chưa thu nợ hay hoàn tiền; không dùng ngưỡng hai người.
- Người thiếu tự ký nộp bù, được ghi riêng khỏi đóng góp. Contract hỗ trợ nộp từng phần đến đúng khoản thiếu; giao diện ban đầu đề nghị nộp toàn bộ phần còn thiếu.
- Thu đủ mọi khoản thiếu rồi mỗi người có số ròng dương tự ký nhận khoản của mình về đúng ví đã khóa. Không rút hộ hay đổi địa chỉ. Chuyển lỗi không đánh dấu đã trả; đã trả thành công không trả lại lần hai.
- Thành viên bất kỳ có thể ký đóng khi mọi xác nhận, nợ và khoản hoàn đã xong, số dư/tiền giữ/nghĩa vụ đều bằng 0. Đóng quỹ không chuyển tiền thêm.
- Có xem lại trước ký, Cancel, dừng chờ, đối soát theo hash và bỏ lượt ký chưa gửi. API lỗi hoặc snapshot cũ hơn biên nhận thì không mở hành động mới.

## Điều kiện thử

Contract mới ABI 6, revision **m7-settlements-v1**: **tạo chuyến đi/quỹ mới cho Mốc 7**. Quỹ Mốc 3–6 và tiền của chúng giữ nguyên. Không đổi contract chuyến đi cũ hoặc tự chuyển số dư.

Dùng lại ba ví có DEMOUSD, XLM Testnet và trustline. Mỗi ví dùng phiên/profile riêng, Varial chọn đúng ví của phiên đang thao tác. Không cần tạo lại ví hoặc cấp lại token nếu còn đủ.

## Bài thử chính — ba người chia đều

1. Tạo chuyến đi mới, mời hai người và cả hai ký tham gia; kích hoạt/khóa danh sách. Mỗi người góp **100** → quỹ **300**.
2. Tạo khoản chi thường **90**, chia đều ba người, hai ví khác duyệt rồi thực hiện thanh toán. Quỹ **210**, mỗi người chịu **30**. Không để yêu cầu mở/ứng chưa hoàn.
3. Mở **Quyết toán cuối chuyến**: mỗi người góp **100**, phần chi **30**, số ròng **70**. Trưởng nhóm bấm **Lập phương án quyết toán**, đọc lại rồi ký.
4. Thử xem lịch sử yêu cầu/hóa đơn: vẫn xem được, không tạo/góp/chi mới. Trưởng nhóm và một thành viên ký **Xác nhận phương án**: **2/3** chưa nhận được hoàn; người cuối ký → **3/3**.
5. Mỗi ví tự bấm **Nhận 70.00 DEMOUSD**, đọc lại rồi ký. Quỹ **210 → 140 → 70 → 0**; ví cá nhân tăng **70**, phí XLM riêng. Đã nhận thì không nhận lại lần hai.
6. Sau khi cả ba nhận đủ, bấm **Đóng quỹ**, xem lại và ký. Hiện **Quỹ đã đóng**. Reload, kết nối lại đúng ví nếu cần: số liệu, xác nhận, biên nhận và trạng thái vẫn còn.

## Bài thử có người thiếu — quỹ riêng

A góp **10**, B/C mỗi người **100** → quỹ **210**. Chi **150**, chia đều ba người → quỹ **60**; phần chi mỗi người **50**.

- Bảng quyết toán: A **−40**, B **+50**, C **+50**. Cả ba ký xác nhận.
- B/C chưa nhận được khi A chưa nộp đủ. A ký nộp **40** → quỹ **100**. Đóng góp gốc A vẫn **10**, số ròng vẫn **−40**, đã nộp bù **40**.
- B/C mỗi người ký nhận **50** → quỹ **50 → 0**. A không có khoản nhận. Sau đó mới đóng quỹ.

## Bài thử bổ sung

- Yêu cầu đang chờ hoặc ứng đã ghi nhận mà chưa hoàn phải chặn lập phương án. Thanh toán/hủy/giải phóng hết hạn và xử lý ứng xong mới thử lại.
- Nếu thử ứng trước, hoàn ứng trước quyết toán. Bảng hiện **Hoàn ứng đã nhận**; khoản đó không cộng lại vào hoàn quỹ.
- Cancel chữ ký xác nhận/nhận hoàn: tiền và xác nhận không đổi. Thử lại đúng giao dịch hoặc bỏ lượt chưa gửi; không ký lại khi kết quả chưa rõ.
- Reload sau một khoản hoàn: chỉ ví chưa nhận còn nút nhận. Chưa trả đủ không đóng được quỹ.

## Giới hạn

Một phương án bất biến/quỹ, không sửa/hủy/mở lại, không tự bỏ qua người vắng hoặc quyền trưởng nhóm vượt qua. Thiếu chữ ký có thể chờ vô hạn. Hai ví không chứng minh hai người. PWA cài đặt và các màn hoàn thiện toàn ứng dụng thuộc Mốc 8.

Varial v1.31.30/iOS 26.2 có thể giấu hộp ký khi bấm ngoài. Đóng/mở lại Varial và Cancel yêu cầu cũ theo [runbook iPhone](../runbooks/iphone-wallet.md) là cách khôi phục lỗi ví, không phải bước của mọi khoản hoàn. Không xóa localStorage để ép giao dịch mới.

[Chạy lại Mốc 7](../runbooks/settlements.md) · [Giao diện](../design/07-settlements.md).

## Bằng chứng kỹ thuật

Contract `CANDOAYV5C7GZ5533NXPMOHKKFUHWVODMIDPT3IPAKRA4SO3NINUEX3I`, Wasm `71c1be72280ca1881d2c30cf26e33606f1fdff3bd09cb1dab3588cde983fb084`. [Deploy Testnet](https://stellar.expert/explorer/testnet/tx/1736bb34354d1b2ca6378b5d68fb1e430ac010d6dd185055771641389ff62a6c), ledger 6014522.

Ngày 01/12/2026 đã qua: **50 Rust**, **253 unit** (136 FE + 73 BE + 44 validators), **72 DB/API**, **4 Playwright**, lint/typecheck, production FE+BE build và Wasm build. Có kiểm thử 10 thành viên/100 lịch sử với text tối đa dưới budget mặc định; index không đọc body lịch sử đã đóng. Rà soát độc lập toàn mốc: 5 Important và 2 Minor đã xử lý trong một lượt sửa, không có Critical.

Bài Testnet chính: quỹ **16301363284595963099**, góp 400 → chi thường 120 → hoàn Minh 40 → QR 40 → còn 200; bốn SAC transfer 50, đóng về 0. [Khoản hoàn đầu](https://stellar.expert/explorer/testnet/tx/d29f441bba748ed498852bb3d24b9a873f516a6503a484ad77ef45a6b490ce7e), [đóng quỹ](https://stellar.expert/explorer/testnet/tx/19dc4fbf763a86d9cca42f940cc88ad8e8b522033fb055a5f86c1a3d7e1be5f1).

Quỹ thiếu riêng **17454284789202810075**: góp 10/100/100/100, phần chi 50/người; A thiếu 40. Nhận trước nợ bị chặn; [A nộp 40](https://stellar.expert/explorer/testnet/tx/07ec983d7c0c5d11496c6ac11e3631962a3c70493053f1690e310ffbacaf29df), ba khoản hoàn 50 rồi [đóng về 0](https://stellar.expert/explorer/testnet/tx/c79fad2baeccd2e00814b342557a17d5c6f0cff344dc94d55696718a4594235e). Replay dùng journal cũ, không trả thêm. [Bằng chứng công khai](../../infrastructure/stellar/settlement-proof.json).

Live QA dùng API/PostgreSQL/RPC thật, session thử gắn với ví vận hành công khai và adapter không ký: hai quỹ CLOSED/0, biên nhận 4/3, hoàn ứng Minh 40, lịch sử yêu cầu/hóa đơn HTTP 200, claim lại HTTP 409. Metadata/session QA tự tạo đã dọn, không xóa dữ liệu người dùng. Ảnh local ở `.local/qa-m7`, đã kiểm tra mobile 390/desktop 1440; Playwright kiểm tra thêm 320. Không có lỗi JavaScript hoặc tràn ngang. Phiên QA đăng nhập sẵn không thay thế đăng nhập/ký Varial thật.

Bản cục bộ chạy cổng 3100/API 3001. Ngày 01/12/2026 Cloudflare tiếp tục trả 429. Đã thử HTTPS qua localhost.run: trang/API trả 200 nhưng kiểm tra trình duyệt cho thấy các tài nguyên tải quá chậm, chưa xác nhận được WalletConnect. Link thử đã dừng; chủ dự án chuyển sang ví tiện ích trình duyệt và quỹ mới rồi xác nhận hai luồng nghiệm thu đã chạy đúng. Không đổi contract, số dư hoặc ví cũ. Ký quyết toán Mốc 7 trên Safari/iPhone và PWA chưa được xác nhận trên thiết bị thật; theo dõi tiếp trong TP19 của Mốc 8. Các luồng iPhone đã nghiệm thu ở mốc trước không thay thế kiểm chứng thiết bị cho thao tác mới.

## Kết quả nghiệm thu của chủ dự án

- Luồng ba người góp 100/người, chi 90: mỗi người nhận 70, chờ đủ 3/3 xác nhận, hoàn từng ví, chống nhận lặp và đóng về 0. Chủ dự án xác nhận đã thử đúng kịch bản, gồm tải lại trang và Cancel chữ ký.
- Quỹ riêng góp 10/100/100, chi 150: số ròng −40/+50/+50, thu 40 trước khi hai người nhận 50, sau đó đóng quỹ. Chủ dự án xác nhận hoạt động đúng.
- Không yêu cầu lặp lại hai kịch bản đã đạt để chốt Mốc 7. Kiểm tra kỹ thuật cuối trước commit chạy lại toàn bộ unit, contract, DB/API, browser, lint/typecheck và production build.

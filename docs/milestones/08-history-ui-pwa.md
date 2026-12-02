# Mốc 8 — Lịch sử, báo cáo, giao diện và PWA

**Chủ dự án đã nghiệm thu chức năng Mốc 8 ngày 02/12/2026 và yêu cầu chốt commit. Chưa bắt đầu Mốc 9.** Không đổi contract/asset hoặc chuyển tiền khỏi quỹ cũ. Dùng lại các ví và chuyến đi đã có.

## Thay đổi

- Lịch sử đã xác nhận lưu bền trong PostgreSQL, không ghi trùng sự kiện/khoản chi. Cursor và projection cùng transaction. Phục hồi biên nhận thành công đã biết qua RPC/Horizon, thử luân phiên để lỗi cũ không chặn biên nhận mới. Khoảng lịch sử ngoài khả năng lưu của RPC được gắn nhãn chưa đầy đủ, không suy đoán giao dịch bị thiếu.
- Báo cáo lấy đóng góp, phần chi, số dư, tiền giữ, ứng trước và quyết toán từ bản đọc contract được xác minh. Tiền nộp bù/hoàn quỹ tách khỏi góp tiền. Đối soát tài sản **toàn contract** hiển thị riêng, không coi là số dư một chuyến đi.
- Hồ sơ, thông báo đã đọc theo từng người, cài đặt, hướng dẫn bắt đầu và liên kết điều hướng. Ngân hàng/MoneyGram/tỷ giá đối tác ghi rõ mô phỏng.
- Manifest, icon và hướng dẫn cài lên iPhone. Mất mạng chặn thao tác mới và cảnh báo dữ liệu cũ, không tự xếp hàng ký/gửi. Không có service worker, không cam kết mở toàn bộ app khi mất mạng.

Nguồn thiết kế và giới hạn đối chiếu nằm ở [ui-coverage](../ui-coverage.md). Figma MCP bị giới hạn Starter nên chưa đánh dấu toàn bộ thiết kế đã đối chiếu; các màn mới tái sử dụng thành phần Mobile đã chấp nhận.

## Bài nghiệm thu của bạn

1. Mở TourPay, kết nối và đăng nhập bằng ví đã có. Không cần tạo ví/quỹ mới chỉ để xem báo cáo. Mở chuyến đi → **Báo cáo chuyến đi**. Đối chiếu tiền góp/phần chi/số dư/tiền giữ và nộp bù/hoàn quỹ với bài thử M7 vừa làm. Quỹ đã đóng có số dư 0 nhưng vẫn giữ lịch sử.
2. Mở **Lịch sử giao dịch**; lọc theo từng thành viên, loại và diễn biến. Thử Trang tiếp/Mới nhất; mở explorer để so hash. Một sự kiện chỉ xuất hiện một lần. Diễn biến lịch sử khác trạng thái hiện tại của yêu cầu. Nếu thiếu sự kiện cũ, app phải báo chưa đầy đủ.
3. Vào **Hồ sơ**, đổi tên và lưu, tải lại trang. Tên giữ lại, địa chỉ ví không sửa được. Đổi sang ví khác phải thấy dữ liệu đúng người, không giữ hồ sơ trước.
4. Vào **Thông báo**, đánh dấu một mục đã đọc rồi tải lại. Sang **Cài đặt**, tắt thông báo rồi mở lại trang thông báo: phải báo đang tắt. Bật lại vẫn giữ dấu đã đọc; ví khác có trạng thái riêng. Nếu chưa có mục, thực hiện một hoạt động quỹ đã được duyệt/xác nhận và đợi vài giây đồng bộ.
5. Thử Back từ quét QR, màn duyệt và quyết toán: không phát sinh hộp ký/giao dịch mới. Thử mở trang riêng khi đã đăng xuất: phải yêu cầu đăng nhập.
6. Trên iPhone thực hiện [checklist PWA](../runbooks/mobile-checklist.md), gồm cài từ Safari, ký một thao tác Testnet từ app đã cài, Cancel, quay lại đúng intent và thử mất mạng.

Đây là nghiệm thu phần mới M8; không cần lặp lại toàn bộ các tình huống chia chi phí/hoàn ứng đã nghiệm thu M4–M7. Nếu cần thử ký từ PWA, dùng một chuyến đi còn hoạt động hoặc tạo quỹ thử riêng, không cố góp vào quỹ đã đóng.

## Bằng chứng kỹ thuật ngày 01/12/2026

- Unit: FE145 + BE80 + validators44 = **269**; PostgreSQL/API: **85**. Kiểm tra loại dữ liệu, lint và production build đã chạy.
- Playwright: **10/10**, gồm 6 ca mới hồ sơ/thông báo/navigation/PWA/offline/phiên đổi ví giữa tab và 4 ca hồi quy QR/quyết toán.
- API thật qua Next proxy → Nest → PostgreSQL → RPC đã đối chiếu hai quỹ proof M7: quỹ 16301363284595963099 góp400/chi200/hoàn200/còn0; quỹ 17454284789202810075 góp310/chi200/nộp bù40/hoàn150/còn0. Lần đối chiếu cuối tại ledger 6021033/6021035 có 34/26 sự kiện, không có lỗi JavaScript. Có lúc chỉ mục chưa tới ledger bản đọc quỹ nên giao diện báo đang thiếu đồng bộ; không coi node tip là mốc đã quét. Chỉ tạo phiên/chuyến đi QA tạm và dọn đúng bản ghi đã tạo; không ký giao dịch tiền.
- Màn báo cáo dữ liệu thật được chụp và kiểm tra 360/390/768/1440 px. Chưa coi browser mô phỏng là iPhone thật.
- Link HTTPS tạm tại phiên làm việc đã kiểm tra trang, chunk JS, manifest, API readiness và demo/config trả 200; mã ghép WalletConnect thật hiển thị và hủy kết nối được, không ghép/ký bằng ví người dùng. Link phụ thuộc tiến trình tunnel, không cố định trong tài liệu.

Chủ dự án đã xác nhận các bước mới chạy đúng ngày 02/12/2026. Giới hạn đối chiếu Figma và các mục chưa có báo cáo thiết bị riêng tiếp tục được ghi rõ.

## Kết quả rà soát và giới hạn còn lại

Một lượt review độc lập phát hiện 5 vấn đề quan trọng, đã có kiểm thử tái hiện trước sửa: watermark RPC, lưu metadata khi SUCCESS, lệch ví giữa tab/đăng xuất offline, chữ ký muộn sau mất mạng, và hash tạo đơn khi replay không theo thứ tự. Chỉ mục dùng cursor đã quét thay vì node tip; profile/notification/report kiểm tra ví kỳ vọng; yêu cầu ký cũ không được tự gửi sau một chu kỳ offline. Dữ liệu creation hash cũ sai nguồn được sửa theo ChainEvent thực có, không sửa số tiền/quỹ.

Metadata XDR được lưu cùng trạng thái SUCCESS và ledger, rồi có thể replay sau khởi động lại ngay cả khi RPC không còn trả receipt. Đã thử bằng XDR của biên nhận Testnet công khai và mô phỏng RPC hết retention. Horizon Testnet thực tế không cung cấp metadata cho biên nhận đó: app ghi nhận rõ HISTORICAL_METADATA_UNAVAILABLE và giới hạn thử lại mỗi ngày. Những biên nhận cũ từ trước khi có lưu metadata, ngoài retention và không có nguồn archive phù hợp có thể không phục hồi đầy đủ; số dư vẫn đọc từ contract.

Vấn đề nhỏ để lại: nút “Tôi đã hiểu cách sử dụng” đang phản ánh trạng thái thao tác trên màn hiện tại, chưa khôi phục hiển thị đã hoàn thành sau tải lại/đổi ví. Tùy chọn vẫn được lưu; không ảnh hưởng giao dịch tiền. Chưa sửa trong lượt này.

Các quyết định phạm vi: giữ nguyên contract/token và quỹ cũ; lịch sử thiếu vẫn báo thiếu dù đã phục hồi các receipt đã biết; chỉ thông báo trong app, không email/push; cài PWA online không có service worker/offline shell; chỉ desktop và iPhone là mục tiêu nghiệm thu, chưa khẳng định Android thật; icon dùng wordmark hiện có và các frame Figma không truy cập được còn chờ đối chiếu. Chi phí tương ứng: không bổ sung getter on-chain cho dữ liệu cũ, không cam kết khôi phục lịch sử vô hạn, không gửi nhắc bên ngoài app hoặc dùng tiền khi offline, và thiết kế/thiết bị còn cần chủ dự án kiểm tra. Reviewer chỉ đọc code; kiểm thử do người triển khai chạy. Hành vi chi/hoàn/QR và quyền hóa đơn giữ thực thi trước đó, kết hợp hồi quy M8; không ký lại mọi luồng tiền thật.

## Nghiệm thu của chủ dự án — 02/12/2026

Chủ dự án xác nhận đã thử và cả năm nhóm dưới đây hoạt động đúng:

| Nhóm kiểm thử | Kết quả người dùng báo |
| --- | --- |
| Báo cáo/lịch sử, tiền góp, phần chi và quyết toán | Đạt |
| Đổi tên hồ sơ, lưu và tải lại | Đạt |
| Đánh dấu thông báo đã đọc, bật/tắt thông báo | Đạt |
| Cài TourPay trên iPhone và thanh toán QR nhỏ từ PWA với quỹ đang hoạt động | Đạt |
| Cancel, mất mạng, quay lại từ Varial, không tự gửi mới/trả trùng | Đạt |

Đây là xác nhận của người dùng trên thiết bị, tách khỏi kết quả browser tự động. Chưa cung cấp thêm model iPhone, phiên bản phần mềm hiện tại hoặc hash của bài thanh toán M8; không tự điền thông tin mới. Các phiên bản iOS/Varial đã được cung cấp trước đó chỉ là thông tin nền. Không yêu cầu người dùng lặp lại các luồng tiền đã đạt để chốt chức năng M8. Các ca bảo vệ phiên khác tab, cookie khi đăng xuất offline và dữ liệu cũ có kiểm thử tự động; không suy ra người dùng đã thử riêng từng ca mở rộng.

Giữ nguyên giới hạn đã công bố: kiểm kê/đối chiếu toàn bộ Figma còn phụ thuộc quyền truy cập; nút hoàn thành hướng dẫn chưa khôi phục trạng thái hiển thị sau tải lại/đổi ví; Android thật chưa được nghiệm thu; PWA online không có offline shell. Không thêm thay đổi chức năng trong bước chốt commit này.

## Kiểm tra kỹ thuật trước commit — 02/12/2026

Chạy lại trên cây mã nguồn đã được nghiệm thu: `npm test` đạt 269 (FE145/BE80/validators44); toàn bộ PostgreSQL/API đạt 85; Playwright đạt 10; lint, typecheck và production build thành công. Browser tự động sử dụng fixture cho luồng giao dịch, không coi là giao dịch tiền thật mới. Bằng chứng đọc API/RPC thật ngày 01/12 và xác nhận kiểm thử PWA/iPhone của chủ dự án ngày 02/12 được ghi riêng ở trên. Không sửa logic chức năng trong bước chốt này.

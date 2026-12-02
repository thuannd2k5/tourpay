# Phủ giao diện TourPay — Mốc 8

Nguồn duy nhất: [TourPay Mobile — Quỹ du lịch + QR Demo](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478). Cùng một FE Next.js responsive cho desktop/mobile/PWA. Không sử dụng bộ web cũ hoặc suy diễn số lượng 57 màn.

## Mức độ đối chiếu nguồn

Ngày 01/12/2026, Figma MCP tạo được phiên nhưng `get_design_context` bị giới hạn gói Starter. Các node dưới đây đã được ghi nhận trong các biên bản trước; chưa thể kiểm kê lại toàn bộ file hoặc khẳng định các màn mới khớp từng pixel. Đây là bảng phủ chức năng và phần nguồn đã biết, không phải inventory đầy đủ của Figma.

| Nguồn đã biết | Route / component | API / contract | Trạng thái |
| --- | --- | --- | --- |
| 2:198 kết nối ví | `/`, `ConnectWallet` | demo/config, wallet balances; TP04–06 | Đã có, dùng lại |
| 2:233 kết nối thành công | `/`, thẻ ví sẵn sàng | auth/session, ví Testnet | Đã có |
| 2:268 lỗi kết nối | `/`, lỗi và phục hồi chữ ký | intent/reconcile | Đã có; hồi quy M8 |
| 2:338 danh sách chuyến đi | `/trips`, `TripsClient` | trips; TP07–08 | Đã có |
| 2:408 tạo chuyến đi | `/trips/new` | trips + CREATE_FUND | Đã có |
| 2:478 tổng quan / nền tảng | `/trips/[tripId]`, `FundPanel` | verified fund; TP08 | Đã có |

Các nhóm chức năng sau dùng lại màu #1033FF, nền #EEF0FF, Be Vietnam Pro, thẻ trắng và nút của Mobile đã được chấp nhận. **Node riêng của từng nhóm chưa xác minh được**; không gán node 2:478 cho mọi màn mới.

| Nhóm | Route / component | Dữ liệu và hành vi | Kiểm tra |
| --- | --- | --- | --- |
| Yêu cầu, duyệt, thanh toán | `/trips/[id]/requests` | requests / hai lượt duyệt / thực hiện đúng một lần | Nghiệm thu M4, browser hồi quy |
| Hóa đơn, hoàn ứng | `/trips/[id]/expenses` | private receipt / advance / reimbursement | Nghiệm thu M5 |
| Cửa hàng và QR | `/merchant`, `/pay/scan` | merchant/orders; camera, ảnh, nhập dữ liệu QR; đơn bất biến | Nghiệm thu M6, browser decoder |
| Quyết toán | `/trips/[id]/settlement` | phương án khóa, đồng thuận, nộp bù, hoàn, đóng | Nghiệm thu M7 desktop; PWA ký/QR/Cancel/phục hồi M8 đã được người dùng xác nhận; không suy ra có bài quyết toán iPhone riêng |
| Báo cáo / lịch sử | `/trips/[id]/reports`, `/history` | reports/history; lọc thành viên/loại/diễn biến, phân trang, ledger, explorer | M8 PG/API/RPC thật + browser |
| Hồ sơ | `/profile`, `ProfileClient` | GET/PATCH me; tên và địa chỉ chỉ đọc; chặn kết quả cũ sau đổi ví | M8 unit/PG/browser |
| Thông báo | `/notifications` | chỉ ChainEvent đã xác nhận; đã đọc riêng từng tài khoản | M8 PG/browser |
| Cài đặt | `/settings`, `ProfileClient(settings)` | bật/tắt thông báo trong app; nhãn mô phỏng ngân hàng/MoneyGram/tỷ giá | M8 PG/browser |
| Hướng dẫn | `/onboarding` | ví, Testnet, trustline, góp/duyệt/quyết toán; xem lại được | M8 build/navigation |
| Cài ứng dụng | `/install`, `InstallHelp` | manifest, icon, hướng dẫn Safari/Chrome/Edge; không tự xin push | M8 browser; người dùng xác nhận iPhone/PWA đạt ngày 02/12/2026 |

Loading, rỗng, lỗi API/không có quyền dùng thông báo riêng trên từng trang. Không có phiên thì yêu cầu đăng nhập. Phiên hết hạn/đổi ví xóa cache riêng, hủy ngữ cảnh ký; không tự ký khi quay lại bằng Back. Khi ngoại tuyến có cảnh báo số liệu là lần đọc trước, chặn API và chữ ký mới; không xếp hàng để tự gửi khi có mạng lại.

Các trang báo cáo, hồ sơ/cài đặt và trang cài ứng dụng được kiểm tra không tràn ngang ở 360/390/768/1440 px. Kiểm tra tự động không thay thế nghiệm thu Figma hoặc Safari/PWA trên iPhone thật. Icon PWA dùng wordmark hiện có, tạo lại bằng `npx tsx infrastructure/assets/generate-pwa-icons.ts`; chưa có icon riêng được xuất từ Figma.

Ngày 02/12/2026, chủ dự án nghiệm thu năm nhóm chức năng M8, gồm iPhone cài PWA và thanh toán QR. Xác nhận này không thay thế việc đối chiếu các frame Figma đang không truy cập được; không đánh dấu inventory toàn file đã hoàn tất.

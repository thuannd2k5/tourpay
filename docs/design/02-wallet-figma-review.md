# Đối chiếu giao diện ví Mốc 2 với Figma

Ngày đối chiếu: 28/11/2026. Phạm vi: kết nối ví, đã kết nối, lỗi kết nối và phần thao tác Testnet của Mốc 2. Chưa triển khai màn chuyến đi/quỹ/phê duyệt của các mốc tiếp theo.

## Nguồn thiết kế

Chỉ dùng file **TourPay Mobile — Quỹ du lịch & QR Demo** đã được chủ dự án chọn:

- [Kết nối ví — 2:198](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg/TourPay-Mobile?node-id=2-198).
- [Kết nối thành công — 2:233](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg/TourPay-Mobile?node-id=2-233).
- [Lỗi kết nối ví — 2:268](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg/TourPay-Mobile?node-id=2-268).
- [Thông số và thành phần dùng chung — 2:478](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg/TourPay-Mobile?node-id=2-478).

Lần này MCP trả được code/screenshot của 2:478, sau đó chạm hạn mức Starter khi đọc cấu trúc trang. Các màn ví được xem trực tiếp trong prototype: Chào mừng → Đăng nhập demo → Kết nối ví → Kết nối thành công/Lỗi kết nối. Không dùng bản web cũ hoặc sửa file Figma. Thông số thành phần dùng chung lấy từ phản hồi MCP; bố cục và trạng thái ví đối chiếu bằng hình ảnh prototype. Chưa có dữ liệu MCP riêng cho từng lớp của các frame ví, nên không tuyên bố trùng từng pixel của toàn bộ thiết kế.

## Kết quả và thay đổi

| Hạng mục | Figma | Kết quả trong code |
| --- | --- | --- |
| Màu nền / chính / chữ | `#eef0ff` / `#1033ff` / `#0a1440` | Dùng cùng token CSS; kiểm tra màu render của thẻ xanh đạt |
| Kiểu chữ | Be Vietnam Pro; tiêu đề màn 24, thẻ nổi bật 30, nội dung 14/12 | Giữ font có sẵn trong dự án, điều chỉnh kích thước/line height theo thành phần Figma |
| Nội dung mobile | Frame 390, lề hai bên 20, nội dung rộng 350 | Browser 390 px đo thẻ rộng đúng 350 px; co giãn ở màn nhỏ |
| Thẻ nổi bật | Xanh, chữ trắng, radius 20, padding 20, gap 7 | Thay bố cục khối trắng lớn bằng thẻ xanh “Kết nối an toàn” / “Ví đã sẵn sàng” |
| Thông tin và ghi chú | Thẻ trắng riêng; ghi chú nền tím nhạt | Tách thẻ ví và ghi chú, padding 14/16, radius 20 |
| Nút | Cao tối thiểu 48, radius 14; nút phụ trắng/chữ xanh | Đồng bộ nút; mobile ưu tiên nút xanh WalletConnect, desktop ưu tiên extension; luôn giữ cả hai lựa chọn để cửa sổ desktop hẹp vẫn dùng được extension |
| Lỗi kết nối | Thẻ xanh đậm “Thử lại nhé” | Dùng thẻ xanh đậm và thông báo lỗi thực tế; không hiển thị cam kết kết quả giao dịch khi chưa đối soát |
| Desktop | File nguồn là mobile | Chuyển các khối thành hai cột, dùng cùng token; đây là bản thích ứng, không phải khớp một frame desktop riêng |
| Điều khiển bị khóa | Phải phân biệt với trạng thái đang xử lý | Bỏ con trỏ `wait` trên mọi nút disabled; trạng thái xử lý tiếp tục có dòng thông báo riêng |

Màn ví không có ảnh minh họa hoặc icon tĩnh cần tải từ Figma. Đã bỏ icon ví tự vẽ ở bản trước vì không có trong màn kết nối mẫu. Các SVG thanh tab của màn tổng quan không thuộc màn ví này và không được đưa vào màn Mốc 2.

## Khác biệt có chủ đích giữa prototype và bản chạy thật

- Prototype dùng tài khoản demo/số dư 150; ứng dụng đọc địa chỉ, số dư và trạng thái giao dịch Testnet thực tế. Không hardcode số tiền mẫu hoặc trạng thái thanh toán thành công.
- Nút “Kết nối ví demo” được thay bằng phương thức ký thực tế. Safari dùng WalletConnect; desktop có thêm extension. Không thêm nút mô phỏng lỗi vào sản phẩm.
- Mốc 2 bổ sung trustline, chuyển thử 1 DEMOUSD, explorer và đối soát; các điều khiển này dùng cùng phong cách thiết kế. Nút “Vào TourPay” của prototype sẽ nối vào màn nghiệp vụ ở mốc thích hợp, không tạo điều hướng giả tới chức năng chưa có.
- Không vẽ đồng hồ 9:41, pin, sóng hoặc home indicator giả trong trang web. Dùng safe-area của thiết bị và thanh hệ thống thực tế.
- Trang hiện là màn gốc nên không thêm nút quay lại/Thông báo chưa có đích. Màn đăng nhập mô phỏng trong prototype không thay thiết kế xác thực ví của TP07.

## Ảnh lưu trong dự án

| Tham chiếu | Bản chạy sau chỉnh |
| --- | --- |
| [Figma kết nối](figma-wallet-review/reference-connect.png) | [Mobile](figma-wallet-review/app-connect-mobile.png), [desktop](figma-wallet-review/app-connect-desktop.png) |
| [Figma đã kết nối](figma-wallet-review/reference-connected.png) | [Mobile](figma-wallet-review/app-connected-mobile.png), [desktop](figma-wallet-review/app-connected-desktop.png) |
| [Figma lỗi](figma-wallet-review/reference-error.png) | [Lỗi kết nối](figma-wallet-review/app-connect-error.png) |

Ảnh tham chiếu gồm giao diện trình xem Figma để giữ nguồn gốc quan sát. Ảnh app đã kết nối dùng ví giả lập chỉ trả địa chỉ/mạng trong browser kiểm tra riêng và API số dư chỉ đọc; chặn endpoint tạo giao dịch. Đây là ảnh kiểm tra bố cục, không thay bằng chứng chữ ký thật của người dùng trong biên bản Mốc 2.

## Kiểm chứng sau chỉnh

- FE: **43/43 tests** đạt; `npm run lint` toàn repo đạt; build production FE bao gồm TypeScript đạt.
- Browser qua HTTPS công khai: 320, 390, 700, 1440 px không tràn ngang; nút phù hợp từng kích thước; lỗi thiếu extension hiển thị đúng; QR WalletConnect thật được tạo và hủy; API/DB ready; không có page error.
- Kiểm tra trực quan các ảnh kết nối, đã kết nối và lỗi; kiểm tra font, kích thước, thẻ, màu và nút sau render. Không tạo khoản chuyển mới để thử thay đổi trình bày.
- Các bằng chứng ký desktop, ký bằng iPhone, Safari, từ chối ký và tải lại được giữ trong [biên bản Mốc 2](../milestones/02-wallet-testnet.md). Bản thay đổi lần này là trình bày, không sửa adapter hoặc logic chuyển tiền.
- Review độc lập phát hiện một trường hợp cần giữ nút extension ở cửa sổ desktop hẹp; đã sửa để không ẩn phương thức kết nối theo chiều rộng. Đồng thời đưa nguyên nhân lỗi lên trước nút thử lại để dễ xử lý hơn.

Đã đối chiếu và xử lý các điểm lệch trong phạm vi màn ví Mốc 2; chờ chủ dự án xem bản cập nhật và nghiệm thu toàn bộ mốc. PWA cài đặt và các màn còn lại tiếp tục theo kế hoạch; chưa bắt đầu Mốc 3.

# Mốc 3 — Người dùng, chuyến đi, quỹ và góp tiền

**Trạng thái: đang triển khai.** Chủ dự án đã nghiệm thu Mốc 2 bằng yêu cầu bắt đầu Mốc 3 ngày 28/11/2026. TP07 đã qua kiểm tra kỹ thuật; TP08 (contract giữ quỹ, thành viên, kích hoạt và góp tiền) đang tiếp tục. Chưa bàn giao hoặc nghiệm thu toàn bộ Mốc 3.

## TP07 đã làm

- Đăng nhập bằng chữ ký thông điệp SEP-53. Challenge có nonce ngẫu nhiên dùng một lần, ràng buộc origin, Testnet, địa chỉ ví và thời hạn 5 phút. Chữ ký sai không tiêu thụ nonce; dùng lại đồng thời chỉ một lần thành công.
- Session 12 giờ, token chỉ lưu hash trong PostgreSQL; cookie HttpOnly/SameSite=Lax và Secure trên HTTPS. Origin của request phải nằm trong cấu hình cho phép, không lấy hostname tùy ý từ header proxy. Đăng xuất thu hồi session.
- API tạo/gửi/đọc intent yêu cầu phiên đúng chủ sở hữu, bên cạnh capability Mốc 2. Có capability của người khác vẫn không truy cập được. Worker đối soát sử dụng đường nội bộ, không vượt quyền API.
- FE phân biệt kết nối ví và đăng nhập. Đổi ví/đăng xuất xóa dữ liệu riêng; kiểm tra context trước/sau ký. Tuần tự hóa verify/logout để phản hồi cũ không để lại cookie của ví trước. Cookie có thể khôi phục phiên đọc khi tải lại trang; ký giao dịch vẫn cần đúng ví đã kết nối.
- Tạo/danh sách/chi tiết/sửa metadata chuyến đi; chỉ người sở hữu hoặc thành viên được xem, chỉ trưởng nhóm sửa. Trường tài chính/quyền hạn không nhận từ biểu mẫu metadata. PATCH giữ lại trường chưa sửa.
- Bản nháp chưa gắn quỹ đã xác nhận, chưa ACTIVE và chưa coi thành viên đã ký tham gia. ID quỹ dự kiến riêng phục vụ giao dịch tạo quỹ sau đó; không suy ra quỹ on-chain từ việc lưu chuyến đi.
- Mức góp dự kiến là thông tin tham khảo, dùng đơn vị nguyên khi lưu; không bắt các thành viên góp bằng nhau.

## Kiểm chứng TP07

| Kiểm tra | Kết quả |
| --- | --- |
| Unit tests toàn repo | 116/116: FE 52, BE 29, validators 35 |
| Database/API trên schema test riêng | 29/29; giữ nguyên database ứng dụng |
| Lint, typecheck, build FE/BE | Đạt |
| Browser 320/390/1440 | Đăng nhập qua API thật bằng chữ ký khóa kiểm tra, tạo bản nháp, hủy sửa, tải lại khôi phục phiên, hai phiên không đọc chuyến đi của nhau; không tràn ngang |

Browser dùng extension giả lập trong ngữ cảnh riêng để ký thông điệp bằng khóa kiểm tra trong bộ nhớ; backend kiểm tra chữ ký thật. Không tạo giao dịch blockchain, không thay bằng chứng người dùng ký thông điệp trong Varial. Dữ liệu kiểm tra riêng được dọn sau khi xác minh quyền sở hữu và không gắn quỹ. Hai migration mới chỉ bổ sung cột/index; không sửa migration đã áp dụng hoặc reset dữ liệu.

## Giao diện và phạm vi tiếp theo

Chỉ dùng bản Figma Mobile đã chọn. Kế thừa các thành phần/thông số MCP đã đối chiếu ở Mốc 2, xem prototype trực tiếp các màn Chuyến đi `2:338`, Tạo chuyến đi `2:408`, Tổng quan `2:478`. MCP vẫn chạm giới hạn Starter, nên chưa có dữ liệu layer riêng cho hai frame mới; không tuyên bố khớp từng pixel. Đăng nhập email mô phỏng trong prototype được thay bằng chữ ký ví đúng kiến trúc đã chốt. Điều hướng chỉ nối chức năng đã triển khai.

Tiếp tục TP08: kiểm thử Rust trước, triển khai contract quỹ, nối API/FE cho mời–tham gia–kích hoạt–góp tiền, deploy Testnet và kiểm chứng 4 thành viên góp 100 → quỹ 400. Chưa có quyền chi tiền/phê duyệt/rút quỹ; các luồng đó thuộc Mốc 4 trở đi.

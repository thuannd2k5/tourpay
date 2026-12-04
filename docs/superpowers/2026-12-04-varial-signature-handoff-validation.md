# Mở Varial cho từng lượt ký trên PWA

Bản mã đã triển khai tại https://app.tourpay.xyz. Giao diện B đã commit riêng ở74935ec; phần kết nối và mở ví khi ký tiếp tục chưa commit, chờ nghiệm thu iPhone.

## Phạm vi và cách hoạt động

- Đăng nhập hiển thị nút **Mở Varial để xác nhận** khi đang ký thông điệp.
- Các thao tác dùng phần chờ ký chung (quỹ, yêu cầu chi, hoàn ứng, QR, quyết toán) hiển thị cùng nút khi đang ký giao dịch.
- Nút chỉ sẵn sàng sau khi SDK báo đúng yêu cầu đã gửi: đối chiếu phiên, Testnet, loại yêu cầu và nội dung. Giao diện chỉ nhận ID nội bộ, loại, trạng thái và hạn mở; không nhận XDR/thông điệp/khóa kết nối.
- Liên kết mở ứng dụng cho lượt ký là `freighterwallet://wc-redirect`, không kèm URI ghép nối. Bấm nhiều lần chỉ mở ví, không tạo yêu cầu hoặc phiên mới.
- Chỉ mở ứng dụng khi người dùng nhấn. Sau khi ký/từ chối, quay lại đúng PWA để xem kết quả; không cam kết iOS tự quay về.
- Giao diện desktop/extension giữ nguyên. Không đổi hợp đồng, backend hoặc cách tính tiền/quyền duyệt.

## Bằng chứng kiểm tra

- 166/166 kiểm tra FE; 15/15 luồng trình duyệt cũ (QR, Cancel/phục hồi, báo cáo, quyết toán).
- Lint, production build/TypeScript và diff-check đạt.
- Kiểm tra mới đã tái hiện lỗi trước sửa và đạt sau sửa: trạng thái gửi/sẵn sàng, sự kiện sai phiên/nội dung, chữ ký đăng nhập/XDR, kết thúc/từ chối/ngắt ví, kết quả cũ không làm mất yêu cầu mới, chặn liên kết lỗi thời.
- Kiểm tra thời gian thực khi PWA bị tạm dừng: chữ ký về sau giới hạn90 giây bị chặn ngay cả nếu bộ đếm chưa chạy lại. Giữ nguyên giao dịch để đối soát/tiếp tục, không gửi chữ ký muộn.
- Kiểm thử bổ sung qua WalletConnect relay thật với ví thử ngẫu nhiên, khóa chỉ trong bộ nhớ; toàn bộ backend được mô phỏng, **không có giao dịch trên Stellar hoặc API ghi vào hệ thống thật**. Đăng nhập và ký XDR hiện đúng nút; nút nằm trong màn hình390×670; mở nhiều lần/focus không thêm RPC; Dừng chờ loại chữ ký muộn; Cancel ẩn nút; chủ động tiếp tục giữ cùng intent, chuẩn bị một lần và submit mô phỏng đúng một lần.
- HTTPS trang chủ, manifest, API readiness trả200; chỉ container FE được thay; các container BE/DB/storage/tunnel vẫn hoạt động.

## Rà soát và các điểm nhỏ ghi nhận

Một lượt rà soát độc lập toàn bộ thay đổi không có lỗi Critical/Important. Ba điểm nhỏ để tinh chỉnh sau:

1. Khi nút mở ví hết thời hạn trong lúc đăng nhập, lời hướng dẫn cần phân biệt rõ hạn của nút với yêu cầu ký vẫn còn trong ví. Hết thời gian mở không tự hủy yêu cầu; người dùng vẫn nên xử lý/từ chối yêu cầu cũ trong Varial.
2. Mất mạng rồi có mạng lại trong lúc chờ đăng nhập có thể làm phần hướng dẫn cuộn lại; không mở ví hoặc gửi lại RPC.
3. Sự kiện gửi trễ của một yêu cầu cũ có nội dung giống hệt có thể khiến nút yêu cầu mới sẵn sàng sớm hơn. SDK thông thường báo gửi trước phản hồi, và lớp bảo vệ chỉ cho một yêu cầu chờ; không có gửi thêm RPC/giao dịch. Có thể thắt chặt đối chiếu đối tượng sự kiện ở lần sau.

Quyết định triển khai: dùng nút mở trực tiếp khi người dùng nhấn, sau tín hiệu gửi thật; chuẩn bị bất đồng bộ và cơ chế iOS không cho phép bảo đảm tự chuyển ứng dụng. Trình duyệt/relay kiểm chứng được vòng đời yêu cầu; việc iOS mở Varial đã cài và trở về PWA cần nghiệm thu trên thiết bị thật.

## Người dùng thử trên iPhone

1. Tải lại https://app.tourpay.xyz trong PWA; kết nối đúng ví Testnet.
2. Bấm **Đăng nhập bằng ví**, đợi nút **Mở Varial để xác nhận** và bấm. Chọn Mở nếu iOS hỏi, ký trong Varial, quay lại đúng PWA.
3. Thử một lượt ký góp quỹ hoặc duyệt/thanh toán Testnet nhỏ. Đối chiếu kết quả và số tiền sau khi quay lại.
4. Thử Cancel trong Varial: PWA báo từ chối, không chuyển tiền. Thử Dừng chờ trên PWA: nút mở biến mất, chữ ký trả muộn không được gửi; xử lý yêu cầu cũ trong ví trước khi tiếp tục.
5. Đối chiếu desktop vẫn dùng popup extension/QR như trước.

Ngày 04/12/2026, chủ dự án yêu cầu commit phần kết nối/ký hiện tại trước khi chuyển tài sản sang USDC Testnet. Đây là ủy quyền commit; không bổ sung tuyên bố nghiệm thu thiết bị thật. Lượt kiểm tra trước commit chạy lại 166 kiểm tra FE, production build/TypeScript, lint và các luồng trình duyệt. Thư mục `.local` chứa bản tải nguồn ví và công cụ QA tạm được loại khỏi lint cùng các thư mục sinh tự động; không đưa nội dung đó vào Git.

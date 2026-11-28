# Tích hợp ví TourPay — Mốc 2

SDK đã khóa: `@stellar/varial-sdk 7.0.0` (ví Varial, tên mới của Freighter), `@stellar/stellar-sdk 17.4.0`; mobile thêm `@walletconnect/sign-client 2.26.1`. Adapter nội bộ: `WalletAdapter` tại `fe/src/services/wallet-adapter.ts`. Desktop dùng extension; lựa chọn WalletConnect cho ví iPhone đã thêm, đang kiểm chứng thực tế. Xem [runbook iPhone](runbooks/iphone-wallet.md).

Adapter xin quyền kết nối, đọc địa chỉ/mạng, ký giao dịch, ký message và ngắt kết nối. Trước và sau cửa sổ ký đều kiểm tra lại địa chỉ và passphrase. Khi thay ví/mạng, context và cache ví bị xóa; kết quả ký từ context cũ không được submit. `signMessage` mới là khả năng adapter, chưa phải đăng nhập; challenge/session thuộc TP07.

## Luồng giao dịch

1. FE sinh UUID idempotency và token truy cập intent 32 byte, lưu trong `localStorage` theo network/địa chỉ ví trước khi gọi prepare. Web Locks trên Chrome/Edge tránh hai tab cùng mở luồng ký của một ví.
2. BE chỉ chuẩn bị hai action của Mốc 2: trustline DEMOUSD cố định hoặc chuyển DEMOUSD qua SAC. Giao dịch có hạn 180 giây, kiểm tra RPC đúng Testnet và SAC đúng asset.
3. BE lưu unsigned XDR, hash tính trước, source và thời hạn trong PostgreSQL. Token chỉ lưu dạng SHA-256 trong DB. Mỗi ví/mạng chỉ có một intent chưa kết thúc.
4. Ví người dùng ký. BE kiểm tra body/hash trùng unsigned XDR và chữ ký hợp lệ từ source trước khi nhận gửi. Không nhận fee-bump hoặc payload thay đổi.
5. DB claim broadcast, lưu signed XDR và thời điểm cùng thao tác trước khi gửi. Submit lặp không tạo khoản chuyển mới; khi crash trước send hoặc mất phản hồi, worker có thể gửi lại chính envelope/hash đó sau 15 giây, trong hạn giao dịch.
6. Mất phản hồi giữ `UNKNOWN/PENDING`; tra hash cũ thay vì suy ra thất bại. RPC xác nhận `SUCCESS/FAILED` mới ghi kết quả tương ứng. Intent chưa gửi được đóng khi hết hạn; intent đã gửi chỉ được đánh dấu `EXPIRED/PROVEN_NOT_INCLUDED` nếu `NOT_FOUND` cùng cửa sổ lịch sử bao phủ từ trước lúc tạo 60 giây đến sau hạn 30 giây. Thiếu lịch sử vẫn giữ chưa rõ.
7. Tác vụ NestJS đọc intent đã lưu mỗi 5 giây, batch 20; PostgreSQL advisory lock tránh nhiều worker chạy cùng batch. Sắp theo `updatedAt/id` và cập nhật sau mỗi lần tra để intent cũ chưa rõ không chặn mãi intent mới.

FE có “Tiếp tục giao dịch đang mở” khi cần ký/gửi lại cùng intent và “Kiểm tra trạng thái giao dịch”. Tải lại hoặc đóng/mở lại trình duyệt có thể tiếp tục từ `localStorage` sau khi kết nối lại cùng ví trên cùng origin. Trước prepare, sau prepare và trước mọi submit đều kiểm tra context địa chỉ/mạng/lần kết nối; cached signed XDR không được bỏ qua kiểm tra. Xóa signed XDR local sau khi BE đã nhận bền vững. Dữ liệu pilot cũ trong sessionStorage được chuyển một lần sang localStorage. Nếu xóa storage thì mất capability ở FE; DB vẫn giữ intent và worker tiếp tục đối soát. Đường khôi phục qua phiên đăng nhập cho trường hợp này thuộc TP07.

## Phạm vi và giới hạn

- API hiện dành cho môi trường phát triển local. Capability bảo vệ đọc/submit intent; chữ ký bảo vệ chuyển tiền. Prepare chưa chứng minh người gọi sở hữu actor; TP07 phải thêm session guard cho prepare/submit/status. CORS không thay thế xác thực.
- Không hỗ trợ tài khoản multisig/fee-bump/đổi khóa ký trong bản thử này; ví demo ký bằng khóa public account thông thường.
- Số tiền dùng chuỗi đơn vị nguyên, BE kiểm tra cent và số dương. Phí XLM tách khỏi DEMOUSD.
- Chuyển thử là ví cá nhân → cửa hàng, chưa qua quỹ TourPay, chưa có phê duyệt hoặc QR đơn hàng.
- Mobile: đã có adapter/QR WalletConnect, iPhone ký trustline/chuyển SAC thành công qua HTTPS, người dùng đã xác nhận chuyển từ Safari, từ chối ký và tải lại/phục hồi đúng. Từng bị Varial chặn HTTP và gặp vòng lặp email Quick Tunnel; dùng HTTPS tạm công khai cho buổi test sau khi chủ dự án đồng ý. Bằng chứng ở biên bản Mốc 2. PWA cài đặt chưa thử, thuộc TP19.
- Figma: chỉ dùng file `taFuWMPNXpu50xQrlI26dg`. Đã đọc component foundations tại node `2:478`: Be Vietnam Pro, nền `#eef0ff`, primary `#1033ff`, text `#0a1440`, card radius 20, button height 48/radius 14. Đã đối chiếu trực tiếp prototype các frame ví `2:198`, `2:233`, `2:268` và chỉnh trình bày theo các thành phần dùng chung. MCP hết hạn mức đọc lớp riêng của frame ví; không tuyên bố khớp từng pixel toàn bộ app. [Ảnh, khác biệt có chủ đích và kết quả kiểm chứng](design/02-wallet-figma-review.md).

Nguồn SDK: [tài liệu ví Stellar](https://github.com/stellar/freighter-developer-docs). Cách thử thực tế và bằng chứng riêng cho CLI/extension ở [biên bản Mốc 2](milestones/02-wallet-testnet.md).

# USDC Testnet cho TourPay

Người dùng đã chọn đề xuất chuyển sang USDC Testnet, giữ quỹ cũ và thêm passkey ở một công việc khác. Yêu cầu hiện tại: commit chức năng ví đang sửa trước, sau đó thực hiện chuyển tài sản; chưa commit phần USDC trước khi người dùng thử.

## Phương án và phạm vi

Dùng USDC Testnet chính thức của Circle (`USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`), SAC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`. Không đổi tên DEMOUSD để giả USDC. Không thay token của contract giữ tiền, xóa DB hay ghi lại bằng chứng cũ.

Triển khai một instance ABI 6 từ đúng Wasm hiện có với USDC làm constructor token. Quỹ/đơn mới dùng instance mới; registry tiếp tục tin cậy chính xác các instance DEMOUSD đã ghi nhận. Giao diện phải lấy tên tài sản theo từng quỹ hoặc token của yêu cầu/đơn; trang ví cá nhân và biểu mẫu tạo mới dùng tài sản đang hoạt động. Các luồng ký, quy tắc chia tiền/phê duyệt/quyết toán không thay đổi.

Lưu cấu hình DEMOUSD cũ thành bản công khai legacy trước khi đổi active config. Kiểm tra mã mạng, issuer Circle chính xác và SAC được suy ra từ asset. Không tự phát hành USDC và không tạo trustline thay ví người dùng. Cấp token qua Circle faucet (hiện 20 USDC/địa chỉ/mạng/2 giờ); chỉ phân phối lại lượng USDC có thật nếu operator có số dư. Không đọc/in seed phrase, private key, token Cloudflare hoặc nội dung .env.

## Lựa chọn triển khai

Giữ nguyên quỹ cũ và triển khai instance mới là lựa chọn đã đề xuất và người dùng yêu cầu thực hiện. Đổi token tại quỹ cũ không phù hợp constructor bất biến; chỉ thay chữ trên UI là sai định danh tài sản. Dùng cùng checkout với nhánh `codex/usdc-testnet` để Docker tiếp tục build từ workspace quen thuộc; phần ví đã được đóng commit riêng.

## Kiểm chứng

Kiểm thử từ chối USDC sai issuer/mạng/SAC; registry hỗn hợp giữ đúng quỹ cũ, chặn token lạ và pin sai; trustline/số dư chỉ đọc đúng USDC Circle dù ví có DEMOUSD/USDC giả; UI cũ/mới hiển thị đúng; các luồng trình duyệt cũ không đổi. Đối chiếu metadata/token của deployment thật trên Testnet, build và triển khai FE/BE qua Docker, xác nhận HTTPS/API. Chuyển tiền bằng ví người dùng còn cần họ ký và có USDC từ faucet.

Nguồn: https://developers.circle.com/stablecoins/usdc-contract-addresses ; https://faucet.circle.com/ ; https://developers.stellar.org/docs/tokens/stellar-asset-contract

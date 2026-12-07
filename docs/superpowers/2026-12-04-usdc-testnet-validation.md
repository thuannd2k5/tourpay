# Chuyển tài sản hoạt động sang USDC Testnet

Phần mở Varial/từng lượt ký đã commit riêng `05857c1`. Thay đổi USDC ở nhánh `codex/usdc-testnet`, chưa commit, chờ người dùng kiểm thử.

## Thực hiện

- Xác minh Circle issuer/SAC trên tài liệu chính thức và RPC Stellar Testnet; SAC executable, symbol USDC và decimals 7 đúng.
- Lưu nguyên bản cấu hình DEMOUSD tại `demo-public-config.legacy.json`; các deployment cũ không thay đổi.
- Triển khai ABI6 instance mới `CABPTMAMJVVI2367WRHCGOA76MKCOC24VXYTWKTBNN6G23RTZRUBFV56` dùng đúng Wasm `71c1be72280ca1881d2c30cf26e33606f1fdff3bd09cb1dab3588cde983fb084`, USDC SAC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`. Receipt `77c832efd820948ae605156f7f1ccc133ecb2ed6922953b21e714971964ff9f5`, ledger 6073275.
- Active public config và local public pins chuyển USDC. Không xuất secrets, thay token của quỹ cũ hoặc sửa DB để đổi tiền.
- Giao diện ví mới dùng USDC. Tên tài sản trong quỹ/yêu cầu/đơn/hoàn ứng/quyết toán/báo cáo/lịch sử theo quỹ hoặc token, giữ DEMOUSD cho dữ liệu cũ.
- Hai ví CLI nội bộ distributor/merchant mặc định được ký USDC trustline bằng danh tính có sẵn của chính chúng. Trước sửa, cả hai chưa có trustline; sau cấu hình đã xác nhận trên Horizon. Không ký cho ví ngoài, không phát hành hoặc cấp USDC. USDC Faucet do Circle quản lý.
- Cập nhật Docker FE/BE; PostgreSQL/object storage/tunnel giữ nguyên. HTTPS app, manifest, API readiness và public asset config trả 200, USDC issuer/SAC đúng.

## Bằng chứng kiểm tra

- RED→GREEN: registry hỗn hợp, asset identity sai issuer/SAC/network, trustline tạo nhầm DEMOUSD, số dư tài sản cùng mã khác issuer, giao diện gắn nhãn USDC/DEMOUSD.
- Root `npm test`: 168 FE + 106 BE + 44 validators = 318 kiểm tra đạt.
- Playwright: 16/16 đạt, gồm QR/decoder/review/receipt riêng cho DEMOUSD và USDC, Cancel/phục hồi, navigation/PWA và quyết toán. Backend/ví của các bài này được mô phỏng; không phải chứng cứ chuyển USDC thật.
- Lint, production build, typecheck và diff-check đạt. Docker build FE/BE thành công.
- Đọc trực tiếp ba quỹ cũ: DRAFT 0, ACTIVE 300 DEMOUSD, CLOSED 0. Kiểm tra lại bên trong container BE sau cập nhật: active USDC, 7 deployment được đăng ký, quỹ cũ ACTIVE vẫn 300 DEMOUSD.
- Chuẩn bị trustline thật qua SDK/RPC: asset code USDC, issuer Circle; không ký hoặc submit giao dịch của ví người dùng. Không có intent đang mở tại thời điểm kiểm tra trước chuyển container.

## Rà soát độc lập và xử lý

Không có Critical. Một Important: CLI bảo trì còn dùng registry một tài sản, tái hiện `Untrusted deployment` trên `inspect`. Đã đưa cùng legacy allowlist vào CLI; chạy lại `inspect` đạt trên quỹ ABI6 DEMOUSD với 24 mục, không ghi lên chain.

Một finding ban đầu xếp Minor về proof runner cũ đọc nhầm active USDC config được nâng Important vì làm hỏng các lệnh đối chiếu đã được tài liệu hóa. Đã thêm lựa chọn cấu hình đã xác minh theo SAC của deployment; bài kiểm tra RED thiếu selector → GREEN giữ đúng environment/journal cũ và từ chối tài sản lạ. Chạy lại toàn suite sau sửa.

Quyết định giữ suppression của FundActions ở contract không còn current như trước: quỹ cũ giữ lịch sử/số dư và các màn hình xử lý yêu cầu/quyết toán hiện có; người dùng tạo chuyến đi mới cho luồng góp USDC. Không triển khai passkey trong thay đổi này.

## Quy trình nghiệm thu

Mở https://app.tourpay.xyz, từng ví chọn Testnet, ký Cho phép nhận USDC, nhận USDC tại https://faucet.circle.com/, rồi tạo chuyến đi mới. Thử A/B/C góp 5/người → 15; trả QR 3 → 12; quyết toán nhận 4/người → 0. Thử Cancel, tải lại và đối chiếu ví cửa hàng tăng đúng một lần. Kết quả người dùng tự ký kiểm thử được ghi ở phần nghiệm thu cuối tài liệu. Hướng dẫn chi tiết: `docs/runbooks/usdc-testnet.md`.

## Sửa kiểm tra trước khi gửi sau thử nghiệm ngày 07/12/2026

- Người dùng ký trả QR 3 USDC nhưng nhận `Prepared transaction stale`. Đọc intent cho thấy `broadcastAt=null`: các lượt bị chặn chưa được gửi lên Stellar.
- Tái hiện bằng RPC, không submit: giao dịch chưa có authorization được mô phỏng theo record; sau assemble, preflight mặc định enforce. Cùng yêu cầu thành công nhưng ngân sách cần tăng từ 2,750,905 lên 2,756,073 instructions; phí mẫu từ 36,488 lên 36,489 stroops, footprint/IO không đổi. Không có bằng chứng để khẳng định quỹ đã thay đổi như thông báo cũ.
- Chuẩn bị tất cả lời gọi Soroban bằng hai bước: record/assemble, rồi enforce/assemble với cùng allowance 100,000, trước khi yêu cầu ví ký. Classic trustline không thay đổi. Preflight vẫn chặn tăng tài nguyên/footprint/phí và không sửa XDR đã ký.
- Thêm ca RED→GREEN tái hiện ngân sách tăng sau authorization và ca từ chối nếu enforce thất bại. Sửa nội dung thông báo, chỉ hướng dẫn ký lại yêu cầu còn hiệu lực.
- Kiểm tra sau sửa: 168 FE + 108 BE + 44 validators = 320 ca đạt; lint, typecheck, BE build và FE production build đạt. Lần chạy nhiều worker ban đầu hết bộ nhớ; chạy tuần tự với giới hạn heap/worker đạt. Không thay đổi cấu hình test của dự án.
- Docker/WSL mất phản hồi sau khi máy thiếu bộ nhớ. Dừng build, thử restart Docker Desktop, terminate/shutdown distro docker-desktop không phục hồi. Windows từ chối restart WslService do không có quyền quản trị. Người dùng đã khởi động lại máy; sau đó mở lại Docker Desktop, build lần lượt BE rồi FE thành công và recreate đúng hai container. PostgreSQL/object storage/cloudflared giữ nguyên. Cả năm service đang chạy, BE/FE/PostgreSQL healthy.
- Sau triển khai: HTTPS app, manifest, API proxy config và readiness đều HTTP 200; config đúng USDC. Kiểm tra prepare → enforce → preflight trong chính container BE mới bằng một lời gọi CREATE_ORDER chỉ mô phỏng, thêm chữ ký ngẫu nhiên không hợp lệ để mô hình kích thước envelope; PASS, không submit hoặc tạo intent. Luồng EXECUTE_REQUEST được bảo vệ bởi ca regression; kết quả chuyển USDC thật được ghi ở phần nghiệm thu dưới đây.
- Đối chiếu trực tiếp find_fund ngay sau triển khai: quỹ ACTIVE, balance 150,000,000 (15 USDC), reserved 30,000,000 (3 USDC), các khoản chi vẫn 0; lượt thanh toán cuối lúc chẩn đoán có broadcastAt=null.
- Không gửi thanh toán, ký bằng khóa người dùng, sửa số dư hoặc cập nhật DB trong quá trình chẩn đoán. QR trong ảnh hết hạn lúc 19:38:24 ngày 07/12; sau hạn phải giải phóng yêu cầu hết hạn nếu có tiền giữ rồi tạo đơn QR mới để thử tiếp.

## Nghiệm thu USDC ngày 07/12/2026

Người dùng xác nhận sau bản sửa: luồng thanh toán đã hoạt động đúng và mỗi ví đã nhận lại 4 USDC khi quyết toán, đồng ý chốt commit. Đọc lại `find_fund` cho chuyến đi `97c85d7d-566c-45e4-a89f-2544b3ea2dee` tại ledger 6125116: trạng thái Closed, balance 0, reserved 0. Các thao tác xác nhận/thanh toán/nhận hoàn/đóng quỹ do người dùng tự ký trong ví.

Kiểm tra lại trước commit: build packages, toàn bộ 320 unit tests với `--maxWorkers=1`, typecheck, lint và diff-check đạt. Không thay đổi code sau bản đã chạy trên Docker và được người dùng nghiệm thu; bổ sung bản ghi nghiệm thu này.

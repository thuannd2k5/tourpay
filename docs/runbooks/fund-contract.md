# Vận hành contract quỹ — Mốc 3

Chạy từ thư mục TourPay bằng công cụ/pin trong README. Public deployment ở `infrastructure/stellar/fund-deployment.json`; public proof ở `infrastructure/stellar/fund-proof.json`. Chỉ dùng Testnet, không khóa cá nhân trong BE/Git.

## Build, deploy và đối soát

`cargo test -p tourpay funds` → `stellar contract build` → `npm run demo:deploy:funds`. Script xác minh mạng, dùng alias distributor sẵn có, salt xác định từ environment+Wasm, lưu journal trước khi gửi và đối soát cùng hash khi chạy lại. Không ghi đè record nếu đổi Wasm/contract. Không tạo lại environment DEMOUSD chỉ để chạy tiếp Mốc 3.

`npm run demo:prove:funds` dùng bốn alias demo An/Linh/Minh/Vy, tạo/mời/nhận/kích hoạt và góp100 mỗi ví, có journal từng giao dịch. Chạy lại chỉ tra receipt cũ và đọc balance/reconciliation; không tự bù tiền đã tiêu. Hash public proof là bằng chứng CLI, không phải bằng chứng người dùng ký UI.

Contract này không có upgrade/rút/chi/hoàn tiền; token Testnet góp vào chưa lấy ra ở Mốc 3. Mốc 4 dùng revision/quỹ demo mới và giữ deployment/proof cũ. Không đổi record trỏ quỹ cũ sang code mới.

## Đồng bộ và TTL

API đọc/xác minh Wasm, asset, owner/id và dữ liệu quỹ; DB metadata/projected members không thay quyền contract. Worker tối đa3 trang events100/trang,10 trip mỗi vòng5 giây khi vòng trước xong, advisory lock riêng. Events/cursor commit cùng transaction; lỗi không tiến cursor. fund_id0 hợp lệ từ contract vẫn được index dù ứng dụng sinh ID dương.

Persistent TTL được tăng trong giao dịch contract khi cần, giới hạn theo maxTTL mạng; mô phỏng GET không commit gia hạn. Cần theo dõi footprint instance, Wasm và persistent keys Fund/TotalAccounted, cảnh báo trước TTL thấp; các giao dịch trên một quỹ không tự tăng TTL mọi quỹ khác. Bản demo chưa có daemon gia hạn/phục hồi tự động.

Có thể gửi giao dịch getter bằng alias vận hành để thực hiện các extend_ttl trong contract; phải dùng `--send=yes`, kiểm tra phí và receipt trước/sau. CLI30 hỗ trợ `stellar contract extend` và `stellar contract restore` cho footprint, xem `--help` để chọn đúng key/Wasm; dữ liệu đã archive cần khôi phục footprint trước khi gọi. Không coi read simulation là đã gia hạn hay tự trả về0 khi key bị archive. Các thao tác bảo trì này chưa được kiểm thử bằng một lần archive thực tế ở Mốc 3; giữ nguyên cursor/trạng thái và điều tra khi RPC thiếu retention.

Ví dụ getter gửi thật (chỉ Testnet, dùng alias đã có; không nhập secret vào lệnh):

`stellar --config-dir "$env:USERPROFILE/.tourpay/stellar-testnet" contract invoke --network testnet --id CCN3EIPJZRNO5ZURV24DECXRPEQJRBIQ2ZSZLIRY42VRZUIC4FZ7QEMQ --source-account tourpay-16b4bdfe-an --send=yes -- get_fund --fund_id 11484069828866100355`

Lệnh trên có trả phí mạng test và có thể kéo dài TTL, không góp/chuyển DEMOUSD. Chỉ thực hiện khi bảo trì cần thiết; chưa chạy lệnh này chỉ để tạo thêm receipt.

## HTTPS cho người dùng thử

FE production3100, API3001 và database55432. Build FE với `NEXT_PUBLIC_API_URL=/api/backend`, proxy nội bộ tới3001; mỗi URL tunnel mới cần thêm chính xác vào `FE_ADDITIONAL_ORIGINS` rồi restartBE. Session/challenge gắn origin; đổi domain phải đăng nhập lại, không tự mang capability giao dịch từ domain cũ sang mới. Không đổi domain khi còn giao dịch chưa rõ kết quả.

Chỉ mở public tunnel theo phạm vi chủ dự án đã cho phép; dừng khi kết thúc buổi test. Không dùng quick tunnel làm hosting production. Link tạm được gửi trong chat; không hardcode trong code hay bản build.

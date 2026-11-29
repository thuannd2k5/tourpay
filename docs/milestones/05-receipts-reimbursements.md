# Mốc 5 — Hóa đơn riêng tư và hoàn tiền ứng trước

**Trạng thái: TP12 đã được chủ dự án nghiệm thu ngày 29/11/2026.** Nhánh `codex/moc-5-reimbursements`. Chủ dự án xác nhận bản sửa xem/tải hóa đơn hoạt động trên cả trình duyệt và điện thoại, đồng ý chốt commit Mốc 5. Phạm vi TP12; QR (Mốc 6), quyết toán (Mốc 7) và cài PWA (TP19) chưa triển khai.

**Cập nhật sau khi chủ dự án chạy thử:** chủ dự án báo đã thử thành công hóa đơn và hoàn về ví, gồm hoàn 30, phân bổ ba phần 10, từ chối sau hai lượt duyệt và hoàn lớn hơn đóng góp cá nhân. Phân bổ là phần chi phải chịu, không phải danh sách ví nhận hoàn; dữ liệu này đã được lưu ở Mốc 5, quyết toán dùng nó ở Mốc 7. Đã bổ sung hai thao tác **Xem hóa đơn** và **Tải tệp** theo phản hồi bắt buộc tải xuống; chủ dự án đã kiểm tra lại trên cả trình duyệt và điện thoại và xác nhận hoạt động tốt.

## Đã làm

- Trong quỹ mới, mở **Hóa đơn và hoàn ứng** → **Khai khoản ứng**. Người đã trả hộ nhập số tiền, mô tả, phần chia và tải chứng từ; xem lại trước khi ký. Người nhận luôn là ví người ứng, không nhập địa chỉ khác.
- Hóa đơn JPEG/PNG/PDF tối đa 10 MiB lưu trong S3-compatible storage riêng tư; PostgreSQL lưu metadata, contract lưu mã SHA-256 và định danh khoản ứng. Kiểm tra kích thước, loại, dấu đầu tệp và SHA-256; xác minh lại đối tượng lưu trữ trước khi đánh dấu hoàn tất. Không đưa ảnh hoặc tệp gốc lên blockchain.
- **Xem hóa đơn** mở ảnh/PDF trong hộp thoại, không tự lưu tệp xuống máy. **Tải tệp** là thao tác riêng, có cả trong hộp xem. Có nút đóng, hỗ trợ Escape trên máy tính; URL Blob tạm bị thu hồi khi đóng/đổi phiên/unmount. PDF dùng trình xem của trình duyệt; chủ dự án đã xác nhận thử xem trên điện thoại và trình duyệt thành công.
- Quyền upload/download có hạn 5 phút, gắn đúng phiên đăng nhập đã xác thực, tệp và chuyến đi. Upload thuộc người khai; download dành cho thành viên đã xác nhận. URL qua API cùng origin, không dùng địa chỉ localhost S3 trên iPhone. Đăng xuất/đổi ví hủy thao tác tệp đang chạy và xóa cache riêng tư.
- Upload hoàn tất bất biến. Gia hạn dùng điều kiện cập nhật nguyên tử, không thể ghi lùi COMPLETE khi PUT vừa xong. Lượt chưa hoàn tất đã hết hạn có thể được thành viên khác nhận lại; đổi cả token và object key để lượt cũ không ghi đè lượt mới.
- Hai ví khác người ứng ký duyệt. **Chỉ lượt thứ hai thành công mới ghi chi phí và nghĩa vụ hoàn ứng**, đồng thời giữ tiền. Trước đó là khoản chờ xác nhận, chưa được tính thành chi phí.
- Hoàn ứng chuyển token từ contract về người ứng, giảm tiền quỹ và nghĩa vụ chưa hoàn; **không cộng chi phí lần hai**. Thanh toán lỗi không ghi đã hoàn. Cùng khoản ứng đã trả không được trả lại.
- Hủy/từ chối/hết hạn yêu cầu sau khi chi phí đã được xác nhận chỉ giải phóng tiền giữ; nghĩa vụ vẫn còn. Người ứng chọn **Lập lại yêu cầu hoàn ứng**, giữ đúng khoản chi/chứng từ/phần chia, cần hai lượt duyệt mới. App mở lại cùng mã yêu cầu, tăng phiên bản, đặt hạn mới 24 giờ. Phiên bản cũ không dùng được; lịch sử sự kiện vẫn được lưu.
- Khoản chưa đủ duyệt có thể sửa tài chính qua danh sách yêu cầu, mất lượt duyệt cũ. Khoản đã được xác nhận không sửa nội dung tài chính. Muốn hoàn lại khoản đó phải dùng liên kết khoản ứng gốc.
- Giới hạn demo: 3–10 thành viên, 20 khoản ứng/quỹ, 100 mã yêu cầu/quỹ; mở lại cùng mã hoàn ứng không chiếm chỗ mới, kể cả khi đã đủ 100 mã. Không có quyền quản trị rút tiền hoặc bỏ qua duyệt.

Đẳng thức kế toán v4: **Tổng đóng góp + ứng trước đã xác nhận chưa hoàn = số dư tiền quỹ + chi phí đã phân bổ**. Hóa đơn trùng nguyên tệp không tạo khoản ứng khác trong cùng quỹ. Ảnh chụp lại hoặc tệp sửa bytes cần con người đối chiếu; không tuyên bố tự phát hiện mọi gian lận.

## Contract mới và bằng chứng Testnet

Contract v3 của Mốc 4 bất biến và chưa có ABI hoàn ứng. Vì vậy **tạo chuyến đi/quỹ mới** cho Mốc 5, dùng lại ba ví có sẵn. Quỹ cũ vẫn đọc từ contract cũ; không di chuyển hoặc nhân bản số dư cũ.

| Nội dung | Kết quả |
| --- | --- |
| Revision đang chọn | `m5-reimbursements-v2`, ABI v4 |
| Contract | `CBUBR54JO6RA7QEIJILFXCGQT2FDRNKCWA5XQVHF77XK27ZD36CBNZ5A` |
| Wasm SHA-256 | `24f73103203e345155ed35efe23fc8c6a4f242972613e58732eda96c7512296d` |
| Deploy | [82341b10…943df9](https://stellar.expert/explorer/testnet/tx/82341b100e33498e6e44a8ce8963aaed4e7b80bc817a192e9ea4ee2935943df9), ledger 5983072 |
| Bài thử | Bốn ví vận hành góp 100/người → quỹ 400; chi trực tiếp 120 → 280; Minh ứng 40, chia 10/người |
| Xác nhận và hoàn | An + Linh duyệt, Vy thực hiện; [36a9f73c…7c0488](https://stellar.expert/explorer/testnet/tx/36a9f73c72e11cf11b666008f96e18abdf66d338b59413fed7cfea52df7c0488), ledger 5983107 |
| Sau hoàn | Quỹ 240, giữ 0, nghĩa vụ 0; chi phí tổng 160, mỗi người 40; Minh nhận đúng 40 |

[Proof công khai](../../infrastructure/stellar/reimbursement-proof.json) lưu snapshot, hash tệp và từng giao dịch. Công cụ kiểm tra sự kiện chuyển token của chính giao dịch đã ghi, không lấy biến động ví về sau làm bằng chứng của lần hoàn cũ; chênh lệch tặng ngoài sổ dương được tách khỏi thiếu hụt. Chạy lại đối soát cùng journal, không tự trả thêm. Revision v1 từng thử kỹ thuật vẫn được lưu riêng; v2 bổ sung mở lại yêu cầu ở giới hạn 100. Không nâng cấp hoặc xóa contract v1/v3 đang giữ token.

Bài thử CLI dùng alias ví vận hành, khóa ngoài repo và backend; không dùng khóa cá nhân của chủ dự án. Browser QA dùng phiên thử tạm và adapter chỉ trả public key rồi từ chối ký. Các bằng chứng kỹ thuật này được tách khỏi xác nhận thử thủ công của chủ dự án trong biên bản.

## Đã tự kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| Rust | 35/35, gồm ghi chi phí một lần, ràng buộc người ứng/chứng từ, hủy còn nợ, mở lại ở giới hạn 100, rollback chuyển lỗi |
| Unit | 212/212: FE 113 + BE 64 + validators 35; chạy lại trước commit nghiệm thu |
| PostgreSQL/API | 58/58, schema thử riêng; quyền tệp, phiên khác, gia hạn đồng thời, thu hồi lượt bỏ dở, evidence binding |
| Chất lượng/build | lint, typecheck, build FE/BE, `cargo fmt --check`, Wasm build đạt |
| Database chính | Migration thứ 8 chỉ thêm bảng/cột/index/FK, đã áp dụng; giữ dữ liệu cũ |
| Storage thật | PUT/HEAD/GET đúng hash; GET không xác thực bị chặn |
| Browser qua HTTPS | Raw PDF upload; tải đúng bytes; phiên khác cùng ví không dùng được grant; người chưa đăng nhập không đọc được |
| UI/intent | 320/390/1440 px không tràn ngang; xem lại 40 và người nhận cố định trước ký; từ chối để PREPARED, chưa broadcast; reload không tự ký |
| Xem/tải tách riêng | Ba kiểm thử preview RED→GREEN: ảnh không tự tải, PDF xem trước/tải khi chủ động bấm, đổi phiên đóng và thu hồi URL; FE 113, lint/typecheck/build đạt. Browser kiểm tra ảnh đã giải mã và PDF, nút đóng/Escape, tệp tải đúng bytes, khung xem 320/390/1440 px |
| WalletConnect | Relay thật hiển thị QR, hủy xóa QR; API/database ready, không công khai `.env` hoặc config cục bộ |
| Tương thích | Proof Mốc 4 đối soát lại thành công qua deployment v3 lưu riêng, dù Wasm hiện tại là v4 |

Một lượt review độc lập toàn Mốc 5 phát hiện 5 mục Important và 2 nhóm Minor. Đã xử lý trong một đợt sửa và kiểm thử: giới hạn yêu cầu gây kẹt nợ, tranh chấp gia hạn, chiếm hash bỏ dở, grant khác phiên, tác vụ tệp đổi ví; sửa preview/notice và proof đối soát. Không chạy lại một lượt review độc lập sau sửa. Chủ dự án đã xác nhận hoàn ứng và thao tác xem/tải trên trình duyệt/điện thoại. Không suy rộng xác nhận này thành đã thử mọi phiên bản ví/trình duyệt hoặc mọi trường hợp biên bên dưới. Không có quyền điều khiển cách Varial mở lại hộp ký bị ẩn.

Giao diện tái sử dụng các thành phần đã chấp nhận từ Figma Mobile duy nhất. MCP Figma gặp giới hạn Starter khi đọc lại; chưa đối chiếu pixel từng màn Mốc 5. [Báo cáo giao diện và ảnh](../design/05-receipts-reimbursements.md).

## Bạn chạy thử như sau

1. Mở link HTTPS được gửi trong chat. Kết nối ví và đăng nhập lại nếu domain thay đổi. Tạo **chuyến đi mới** với ba ví đang dùng được → cả hai thành viên nhận lời mời → kích hoạt/khóa danh sách. Mỗi người góp 100, tổng quỹ **300 DEMOUSD**.
2. Bằng ví người ứng, vào **Hóa đơn và hoàn ứng** → **Khai khoản ứng**. Chọn PDF/ảnh hóa đơn, nhập 40, mô tả và phần chia. Có thể dùng [PDF demo](../../infrastructure/stellar/fixtures/m5-advance-receipt.pdf). Xác nhận người nhận là chính ví người ứng, xem lại rồi ký.
3. Hai ví còn lại mở chuyến đi → **Yêu cầu chi và phê duyệt**, chọn khoản hoàn ứng và **xem/tải chứng từ**, lần lượt ký duyệt. Sau lượt hai: số dư quỹ vẫn 300, giữ 40, khả dụng 260, chi phí đã xác nhận 40 và ứng chưa hoàn 40.
4. Một thành viên ký **Hoàn ứng 40 DEMOUSD**. Sau xác nhận: quỹ **260**, giữ **0**, ứng chưa hoàn **0**, chi phí vẫn **40**; ví người ứng tăng **40** so với ngay trước lúc hoàn. Phí XLM riêng. Reload giữ nguyên số liệu; khoản đã trả không còn thao tác trả thêm.
5. Thử thêm một khoản nhỏ, đủ hai lượt duyệt rồi người ứng hủy: không chuyển tiền, tiền giữ về 0, nghĩa vụ vẫn còn. Trong **Hóa đơn và hoàn ứng**, chọn **Lập lại yêu cầu hoàn ứng**; phải về 0/2, tăng phiên bản, giữ nguyên nội dung. Duyệt và hoàn lại chỉ thanh toán nghĩa vụ đó, không ghi chi phí mới.
6. Thử tệp sai loại/quá giới hạn; thử Cancel trong ví; đăng xuất rồi thử đọc hóa đơn. Tệp không hợp lệ bị từ chối, Cancel không đổi tiền, người chưa đăng nhập không đọc chứng từ. Đổi ví khi đang chọn/tải tệp phải ngừng thao tác cũ.
7. Với một khoản đã có hóa đơn, bấm **Xem hóa đơn**: phải hiện ảnh/PDF trong khung, không tự lưu file. Thử **Đóng**, mở lại, rồi bấm **Tải tệp** để chủ động lưu. Kiểm tra ít nhất một ảnh và một PDF trên Safari iPhone; khả năng xem PDF phụ thuộc trình duyệt, nút tải vẫn có để mở bằng ứng dụng PDF.

Nếu chỉ có ba ví, chia đều 40 thành 13,34 + 13,33 + 13,33 theo thứ tự cố định. Một người có thể chịu toàn bộ hoặc nhập phần riêng, nhưng người nhận hoàn luôn là người ứng. Trường hợp đã thử trên Mốc 4 vẫn áp dụng: người tạo không tự duyệt, hai ví khác nhau, thiếu khả dụng không hoàn tất lượt duyệt cuối.

Nếu Varial v1.31.30/iOS 26.2 bị ẩn hộp ký sau khi chạm ngoài: theo [runbook iPhone](../runbooks/iphone-wallet.md), dừng chờ ở web, mở lại ví và từ chối yêu cầu cũ, kiểm tra trạng thái rồi mới tiếp tục cùng giao dịch. Đây là nhánh khôi phục ngoại lệ, không phải bước bắt buộc của mỗi lần thanh toán.

**Chủ dự án đã nghiệm thu Mốc 5 và cho phép commit; chưa yêu cầu bắt đầu Mốc 6.** Quyết toán chặn khi còn nghĩa vụ hoàn ứng là điều kiện triển khai ở Mốc 7, chưa có màn/hàm quyết toán để thử ở đây.

## Chạy lại môi trường

Xem [runbook hóa đơn](../runbooks/receipts-reimbursements.md). Không xóa Docker volume, tạo lại token environment hoặc xóa journal để chạy lại. Link quick tunnel thay đổi khi mở lại; thêm đúng origin mới vào backend và kết nối/đăng nhập lại ví tại domain đó.

## Kết luận nghiệm thu ngày 29/11/2026

Chủ dự án xác nhận “ổn rồi tôi đã test xem trên cả trình duyệt và điện thoại rồi” sau khi đã báo thử thành công hóa đơn/hoàn tiền. Phần xem/tải riêng đã đạt yêu cầu trên thiết bị của chủ dự án. TP12 được chốt; chỉ tạo commit Mốc 5 trên nhánh hiện tại, giữ nguyên workspace và dịch vụ đang phục vụ demo. Không tự push, merge hoặc triển khai Mốc 6. Danh sách thử ở trên là hướng dẫn đối chiếu/hồi quy, không phải tuyên bố người dùng đã thực hiện mọi trường hợp trong đó.

# Mốc 3 — Người dùng, chuyến đi, quỹ và góp tiền

**Trạng thái: đã được chủ dự án nghiệm thu ngày 28/11/2026.** Cập nhật 28/11/2026. Mốc 2 đã nghiệm thu bằng yêu cầu bắt đầu Mốc 3. Tiến độ tiếp theo nằm ở [biên bản Mốc 4](04-requests-payments.md). TP07 checkpoint: `95f5efb`; nhánh Mốc 3: `codex/moc-3-funds`.

## Đã làm

- Đăng nhập bằng chữ ký thông điệp SEP-53: nonce ngẫu nhiên dùng một lần, ràng buộc origin/Testnet/địa chỉ, hạn 5 phút; chữ ký sai không tiêu thụ nonce. Session 12 giờ, cookie HttpOnly/SameSite=Lax/Secure khi HTTPS; DB chỉ giữ hash token.
- Phân biệt kết nối ví và đăng nhập. Đổi ví/đăng xuất xóa cache riêng, ngăn chữ ký từ context cũ; verify/logout tuần tự. Tải lại khôi phục phiên đọc; ký tiếp cần kết nối lại đúng ví.
- Danh sách/tạo/chi tiết/sửa metadata chuyến đi: chỉ chủ hoặc thành viên được xem, chỉ chủ sửa. Bản nháp có mã quỹ dự kiến, không tự coi đã tạo quỹ hay đã xác nhận tham gia. Mức góp dự kiến chỉ là gợi ý.
- Contract quỹ cố định DEMOUSD SAC: chủ tạo/mời, ví được mời tự ký chấp nhận; kích hoạt khi 3–10 thành viên đã chấp nhận và không còn lời mời chờ. Kích hoạt khóa danh sách trước lần góp đầu tiên.
- Thành viên tự ký góp số tiền tùy chọn, tối đa 2 số lẻ; contract kiểm tra số dương/cent/overflow và chuyển SAC thành công rồi mới hạch toán. Số dư, đóng góp và tiền giữ riêng từng quỹ; token chuyển thẳng contract không tự thành đóng góp.
- API intent yêu cầu session đúng actor/chủ intent và capability. Giao dịch quỹ khớp trip/mã quỹ/contract, không nhận contract tùy ý. Xác minh executable Wasm, SAC và chủ quỹ khi đọc; lỗi RPC không trả số dư 0.
- Project thành viên/quỹ từ chain theo ledger tăng dần; snapshot cũ bị từ chối. Events/cursor lưu bền vững trong cùng transaction, deduplicate; worker khóa DB, batch giới hạn và retry. Chưa đồng bộ được thì giữ dữ liệu đã xác minh.
- UI mời/tham gia/kích hoạt/góp tiền, số dư và lịch sử có link Testnet. Từ chối ký có thể tiếp tục cùng intent; tải lại không tự ký/góp lần mới. Lỗi chuẩn bị xác định cho phép sửa yêu cầu, timeout giữ nguyên idempotency key.

## Bằng chứng Testnet

| Nội dung | Kết quả |
| --- | --- |
| Contract | `CCN3EIPJZRNO5ZURV24DECXRPEQJRBIQ2ZSZLIRY42VRZUIC4FZ7QEMQ` |
| Wasm SHA-256 | `d42529fb3ee990248e6dd5e2019a0c7ecbf8039382db8a7494f9fed467d11afc` |
| Deploy | [892998e2…45ea02](https://stellar.expert/explorer/testnet/tx/892998e2031a5900b6fcc5cf01e94f0eebae55ec3d97aa10cef2dad38a45ea02), ledger 5965680 |
| Quỹ thử | `11484069828866100355`, chủ ví demo An |
| Góp quỹ | An/Linh/Minh/Vy mỗi ví 100 DEMOUSD; quỹ 400, mỗi người ghi nhận 100 |
| Đối soát | SAC thực giữ 400 = tổng hạch toán 400, chênh lệch 0 tại ledger 5965956 |
| Lịch sử | 12 sự kiện: tạo, 3 mời, 3 chấp nhận, kích hoạt, 4 góp |

[Public deployment Mốc 3](../../infrastructure/stellar/fund-deployments/m3-funds-v1.json) lưu contract/hash/ledger. [Public proof](../../infrastructure/stellar/fund-proof.json) lưu toàn bộ hash và số dư. Tại lần chứng minh Mốc 3, An còn 899 do đã chuyển thử 1 ở Mốc 2 trước khi góp 100; ba ví còn lại 900. Các ví này tiếp tục được dùng cho proof Mốc 4 nên số dư cá nhân trong snapshot xác minh lại có thể thấp hơn, còn quỹ Mốc 3 vẫn 400. Không diễn giải số dư cá nhân đó là một lần góp thêm vào quỹ Mốc 3.

Bằng chứng 4 ví dùng CLI ký bằng các alias vận hành Testnet, khóa ở ngoài Git và ngoài BE. Không dùng khóa ví cá nhân của chủ dự án. Chạy lại `npm run demo:prove:funds` đối soát journal/hash cũ, không góp thêm 100 lần nữa.

## Đã kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| Rust | 12/12, gồm thiếu/sai auth, auth lồng SAC thực tế, giới hạn thành viên, khóa danh sách, rollback, overflow, cách ly quỹ và token gửi thẳng |
| Unit | 137/137: FE 64, BE 38, validators 35 |
| DB/API trên schema riêng | 35/35: auth, riêng tư trip/intent, projection tăng ledger, dedup/restart cursor và rollback page lỗi |
| Lint, typecheck, build FE/BE | Đạt |
| Browser auth/trip | Chữ ký khóa kiểm tra trong bộ nhớ qua API thật; tạo/sửa/hủy/tải lại, hai phiên không đọc trip của nhau |
| Browser quỹ | Đọc contract thật: 400, 12 events; chuẩn bị góp đúng 100, từ chối ký không broadcast; reload không tự góp |
| Responsive | 320/390/1440 không tràn ngang; ảnh trong [đối chiếu UI](../design/03-trips-funds-figma-review.md) |
| Review độc lập | Hai lỗi phục hồi chuẩn bị và fund ID 0 chặn cursor đã có kiểm thử RED→GREEN; không còn lỗi chặn được tìm thấy |

Browser quỹ dùng session fixture kiểm tra cho ví vận hành và extension giả lập từ chối ký; không thay bằng chứng người dùng ký đăng nhập/thao tác quỹ trong Varial. Ba migration Mốc 3 chỉ bổ sung dữ liệu, không sửa migration cũ/reset database. Dữ liệu QA trip/session/intent chưa broadcast được dọn theo đúng ID tạo trong kiểm tra.

## Cách chủ dự án nghiệm thu

1. Chạy API/FE theo [README](../../README.md); dùng HTTPS khi thử Varial iPhone. Tunnel tạm phải trỏ FE production 3100, API đi cùng origin qua `/api/backend`; thêm origin HTTPS chính xác vào `FE_ADDITIONAL_ORIGINS` rồi khởi động lại BE. Xem [runbook iPhone](../runbooks/iphone-wallet.md).
2. Kết nối đúng ví Testnet, bấm **Đăng nhập bằng ví**, tự xác nhận thông điệp trong Varial. Đây là đăng nhập, chưa chuyển tiền. Bấm **Vào TourPay** → **Tạo chuyến đi**, nhập thông tin → **Tạo chuyến đi**.
3. Trong chuyến đi, bấm **Ký tạo quỹ trên Stellar**, xác nhận giao dịch. Đợi thành công rồi xem quỹ 0 DEMOUSD và trạng thái chờ thành viên. Không bấm tạo lại chỉ vì mạng chậm; kiểm tra trạng thái giao dịch cũ.
4. Chuẩn bị ít nhất 3 ví Testnet riêng: ví trưởng nhóm và hai ví thành viên. Mời từng địa chỉ G… bằng **Ký gửi lời mời**. Mỗi ví thành viên kết nối/đăng nhập trong phiên trình duyệt riêng hoặc đổi ví rồi đăng nhập lại; mở danh sách chuyến đi, vào chuyến được mời và bấm **Ký xác nhận tham gia**. Chưa đủ 3 hoặc còn lời mời chờ thì nút kích hoạt bị khóa.
5. Trưởng nhóm bấm **Kích hoạt và khóa danh sách**, ký. Mỗi thành viên nhập số tiền và **Ký góp quỹ**. Mỗi ví cần XLM phí, trustline và DEMOUSD từ Mốc 2. Nếu tạo thêm ví, tự tạo/ký trustline trước; cấp thử bằng `npm run demo:seed -- G_PUBLIC_ADDRESS`. Không gửi seed/private key. Bốn ví góp 100 thì quỹ 400; ba ví góp 10 thì quỹ 30. Kiểm tra đúng số dư quỹ, từng người và link giao dịch, không nhầm với ví cá nhân.
6. Thử từ chối ký góp: quỹ và ví không đổi. Tải lại khi giao dịch vừa gửi: nối lại đúng ví và kiểm tra hash cũ, không tự sinh khoản góp mới. Khi yêu cầu chưa gửi hết hạn, kiểm tra trạng thái để mở thao tác mới. Thử góp 0 hoặc quá 2 số lẻ bị chặn; sau kích hoạt không có quyền đổi thành viên. Tài khoản ngoài nhóm không xem/sửa chuyến riêng hoặc góp quỹ đó.

Tự kiểm chứng kỹ thuật và kiểm thử thủ công bằng Varial đã đạt. Chủ dự án xác nhận cả từ chối ký và tải lại đều giữ nguyên số dư. Mốc 3 đã nghiệm thu; chỉ chuyển Mốc 4 khi chủ dự án yêu cầu.

## Giới hạn đã chốt cho bản demo này

Contract Mốc 3 bất biến, **chưa có chi tiền/hoàn quỹ và không có quyền nâng cấp/rút quản trị**. DEMOUSD góp vào phiên bản này nằm lại trong contract. Khi triển khai Mốc 4 phải dùng revision và quỹ demo mới, giữ lịch sử deployment/proof cũ; không nâng cấp contract đang giữ quỹ. Chỉ dùng token Testnet của dự án.

Danh sách pending không có chức năng xóa lời mời ở Mốc 3; một người chưa chấp nhận sẽ chặn kích hoạt. Tiền gửi thẳng không được nhận vào nhóm và không có admin lấy chênh lệch. Không có ngân hàng/MoneyGram thật, duyệt chi/QR/quyết toán hoặc cài PWA hoàn chỉnh ở mốc này.

Dữ liệu contract dùng persistent storage và tăng TTL khi giao dịch ghi thành công. GET/simulation không phải tác vụ gia hạn đã commit; cần theo dõi TTL và thực hiện giao dịch gia hạn/phục hồi khi vận hành lâu. [Runbook quỹ](../runbooks/fund-contract.md). RPC retention/archival chưa có nguồn index dự phòng production; lỗi giữ cursor, không bỏ lịch sử im lặng. Mất localStorage mất capability phục hồi intent ở FE, dù worker vẫn tra hash; session không tự tái tạo capability.

## Tiến độ người dùng chạy thử — cập nhật 28/11/2026

Người dùng đã tạo quỹ/chuyến mới `3c5f7e19-3a5b-4bd9-9df0-f5bad0b4c469`, mã quỹ `11309537472937942403`, với 3 ví đã chấp nhận và không có lời mời chờ. Giao dịch kích hoạt mới [41c2d138…7a69b](https://stellar.expert/explorer/testnet/tx/41c2d138ad7c2c5e504d85df43bc4fee7aacd1b032eb391484e3549cbae7a69b) SUCCESS ledger 5968093; đọc contract xác nhận ACTIVE. Lần kích hoạt cũ `a78868df…c80dd` đã EXPIRED/PROVEN_NOT_INCLUDED, không tính là lần kích hoạt thành công. Không thay contract hoặc thêm hủy lời mời: chủ dự án chọn tạo chuyến mới chỉ mời các ví dùng được.

Hai ví thành viên đã tự ký trustline nhưng chưa có token, nên đã cấp mỗi ví 1.000 DEMOUSD bằng script vận hành có journal, sau khi kiểm tra chưa được cấp. Horizon xác minh từng giao dịch chỉ có một payment đúng tài sản/người nhận/số tiền và số dư mỗi ví 1.000 ngay sau cấp:

- `GA2YCYEYIH4BFFPFO66K7MU3BS77SHKBH2Z32KAJK3ZIR2GQYVCOUIQZ`: [19802ae8…0f5a](https://stellar.expert/explorer/testnet/tx/19802ae810df049ac0bda61518157eb00315a7c76e76f3312bc6a52436370f5a), ledger 5968134.
- `GDH7FP62TMOFIL7SLMHCZKPAZBQ5GAQBTIWP2YQ2HAR6LTUUKAHHVAFT`: [edaf543f…3aee](https://stellar.expert/explorer/testnet/tx/edaf543fca1b08bea213220c43225581d0fdecd452eeb2fe28e231a741543aee), ledger 5968137.

Bước tạo/mời/tham gia/kích hoạt bằng ví người dùng đã có bằng chứng thực tế. Ba ví đã góp mỗi ví100 DEMOUSD, contract xác minh ACTIVE và số dư300 (3000000000 đơn vị nguyên), từng người100 tại ledger5968250. Đối chiếu RPC và intent đều SUCCESS:

- GBI72J…RD2D: [4d07d970…5e28](https://stellar.expert/explorer/testnet/tx/4d07d970afc0d94b28d8b652483ec456fafe3afd5c09a42ab6f0648f25925e28), ledger5968117.
- GA2YCY…UIQZ: [70c561ed…f88e](https://stellar.expert/explorer/testnet/tx/70c561ed84f9379c65d8f438cae445f8a1b63a5515bcf0f5be491888469af88e), ledger5968220.
- GDH7FP…VAFT: [e71138c5…7900](https://stellar.expert/explorer/testnet/tx/e71138c586db9e99451d234a395511861818c44a753c1adeb7528bef04097900), ledger5968236.

Luồng chính Mốc 3 đã được người dùng thực hiện thành công. Chủ dự án tiếp tục xác nhận thử từ chối ký: web báo “User rejected the request”, quỹ không tăng; tải lại trang giữ nguyên số dư. Đối chiếu contract lần cuối ở ledger 5968384: ACTIVE, tổng 300 DEMOUSD, ba thành viên mỗi người 100. Hai yêu cầu còn PREPARED chưa broadcast không tính vào quỹ. Bằng chứng từ chối là phản hồi trực tiếp của chủ dự án, kết hợp số dư on-chain không đổi; không suy ra việc từ chối chỉ từ trạng thái intent. **Chốt nghiệm thu Mốc 3; chưa bắt đầu Mốc 4.**


## Ghi nhận trải nghiệm hiện tại

Sau khi tải lại, phiên TourPay vẫn cho đọc dữ liệu nhưng WalletConnect chưa tự khôi phục kết nối ký; cần quét QR nối lại đúng ví khi muốn ký. Đây là giới hạn đã trao đổi trong buổi nghiệm thu. Thông báo từ chối ký ở màn quỹ còn tiếng Anh. Việc nối lại không tự ký hoặc góp thêm tiền. Không cần mở lại các bài thử đã được xác nhận chỉ vì kết nối ví chưa tự phục hồi.

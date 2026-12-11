# Phục hồi nạp/rút mô phỏng vào bản sao riêng

Chỉ Stellar Testnet; VND/THB là sổ mô phỏng. Phục hồi DB không đảo ngược token đã chuyển. Không xóa DB, volume, journal, hay khóa operator để thử lại. Lệnh này không ký/gửi token, không tự thay `.env`, không tự bật worker và **luôn để bản phục hồi tạm dừng**.

## Sao lưu nhất quán

Dừng worker `--watch` bằng Ctrl+C và đóng các terminal worker khác. Khi feature mô phỏng đang bật, lệnh sau giữ cùng khóa operator, dừng đúng container BE đang chạy, xuất journal và pg_dump/chứng từ vào archive mã hóa, rồi khôi phục trạng thái chạy trước đó của BE:

```powershell
npm.cmd run demo:backup -- create
npm.cmd run demo:backup -- verify .local/backups/TEN_FILE.tpbk
npm.cmd run demo:ramps:recovery -- snapshot --execute
```

`snapshot` chỉ xuất journal riêng tư và SHA-256, cũng tạm dừng BE/giữ operator lock. Các lệnh từ chối khi worker giữ lock; không tự xóa lock cũ. Chỉ một producer BE Docker hiện có được quản lý; không chạy thêm BE dev ngoài Docker, không khởi động BE bằng terminal khác trong thời gian bảo trì. Dữ liệu nguồn không bị thay. Trong vài giây bảo trì, API có thể tạm không truy cập được.

Giữ snapshot **mới nhất** cùng mã SHA-256 đã ghi riêng ngoài file, archive DB/chứng từ và khóa archive ở nơi chủ máy kiểm soát. Archive có journal tại thời điểm backup, nhưng không thay snapshot mới hơn nếu sau đó có giao dịch. Nếu DB nguồn đã mất nhưng thư mục journal mới nhất vẫn còn, dừng mọi producer rồi dùng `npm.cmd run demo:ramps:recovery -- snapshot --offline --execute`. Chế độ offline giữ cùng khóa operator/dừng BE, đọc nguyên thư mục và manifest sẵn có; không kết nối DB, không tạo lại thư mục bị mất. Ghi SHA trả về ở nơi riêng và giữ file này làm snapshot mới nhất.

Chỉ backup DB cũ không chứng minh được các chuyển tiền xảy ra sau backup. Checksum bảo vệ bản đã chốt; không thể phát hiện một phần đuôi nhật ký đã mất mà chưa từng được chốt/giữ ở đâu khác.

`demo:backup verify/restore` chỉ xác minh bản sao DB/chứng từ: kết quả `financialRecoveryReady:false`; không cho phép tự mở producer tài chính từ bản DB cũ. Archive trước C vẫn đọc được, chưa có trường journal.

## Diễn tập hoặc phục hồi

Chỉ làm khi đã giữ dữ liệu nguồn và chấp nhận tạm ngưng API. Nên diễn tập trên máy demo khi không có ai ký. Lệnh sau đọc archive cũ và snapshot mới hơn, tạo **DB `tourpay_restore_<id>` mới**, sao chép chứng từ vào prefix riêng, áp migration bổ sung trên DB mới, replay và xác minh:

```powershell
npm.cmd run demo:ramps:recovery -- restore --archive .local/backups/BAN_CU.tpbk --snapshot .local/backups/JOURNAL_MOI.json --sha256 SHA_DA_GHI_RIENG --execute
```

Lệnh giữ BE nguồn dừng sau khi bắt đầu phục hồi, kể cả khi có lỗi. Worker không được tự khởi động. Không cần nguồn DB còn truy cập được để replay; cần `.env` đúng danh tính nguồn, archive/khóa riêng và snapshot đã chốt. File `restore.json`, `recovery.json` và journal mới nằm trong `.local/recovery/tourpay_restore_<id>/`; không đặt metadata trong thư mục journal tài chính.

- Tái dùng nguyên ID người dùng, mapping ví, grant businessKey, quote/rate snapshot, hold, intent, attempt và hash; không dựng payment thay thế.
- Grant chỉ được hồi từ commit journal hoặc posting đã có trong checkpoint; grant chỉ stage mà không có bằng chứng commit phải dừng.
- Mỗi prepared attempt đọc proof RPC/Horizon đúng mạng, asset Circle, nguồn/đích, memo, số tiền và hash. Proof cuối đã lưu được xác minh lại có thể dùng khi live provider thiếu lịch sử; không suy từ số dư hay HTTP 404.
- USDC xác nhận thành công nhưng fiat chưa ghi được áp dụng đúng một lần. MoneyGram không tự xác nhận nhận tiền mặt; chỉ khôi phục claim đã được chính chủ cho phép bền vững.
- UNKNOWN không có proof cuối giữ `ready:false`, bản phục hồi vẫn paused. Thiếu/đổi snapshot/SHA hoặc identity không khớp thì thất bại; không chuyển sang DB cũ để né kiểm tra.

Sau khi provider có proof, đối soát **cùng bản phục hồi**:

```powershell
npm.cmd run demo:ramps:recovery -- resume --record .local/recovery/tourpay_restore_ID/restore.json --execute
```

Khi bản phục hồi chứa nhiều revision tỷ giá nhưng không đủ thứ tự lịch sử, kết quả `policySelectionRequired:true` và chưa ready. Đối chiếu policy hiện hành từ bản cấu hình/ghi chép đã giữ rồi dùng lại lệnh resume kèm `--active-policy UUID_DA_XAC_MINH`; chỉ chọn ID có trong lịch sử đã kiểm. Không tự chọn theo thứ tự UUID.

Khi thất bại, CLI trả JSON an toàn gồm stage, trạng thái dừng producer, record và operation IDs cần xử lý; `status.json` của target được đánh dấu chưa ready và proof sẵn sàng cũ bị loại bỏ. Không đưa file record/journal lên chat.

`ready:true` chỉ nghĩa dữ liệu ramp đã đối soát trong snapshot đó; vẫn `paused:true`, chưa đổi app. `public-proof.json` chỉ chứa hash/ledger/số USDC của ramp đã xác minh và issuer công khai; schema ở `infrastructure/stellar/demo-proofs/simulated-ramps.schema.json`. Không chứng nhận cả vòng Soroban hoặc đăng nhập/nghiệm thu thủ công.

## Trước khi dùng bản phục hồi thật

Giữ API/worker dừng. Đối chiếu tổng VND/THB/postings/holds, từng hash và số dư dự trữ; đối chiếu quỹ/đơn Soroban/chứng từ theo [runbook chung](recovery.md). Journal ramp không dựng lại hồ sơ/chuyến đi/chứng từ được tạo sau bản backup: các dữ liệu đó cần backup mới hoặc phục hồi riêng, không suy đoán.

Chỉ khi không còn UNKNOWN và chủ máy đã xác minh, mới chủ động đổi đồng bộ DB URL/tên DB, journal directory, schema và simulation identity sang bộ mới; Docker BE cần đúng bind mount journal mới. Giữ feature tắt trong lúc đổi. Không copy journal mới đè journal nguồn. Kiểm tra lại cấu hình, ledger audit và quyền truy cập trước bật tính năng; worker vẫn chỉ chạy thủ công. Công cụ không tự chuyển môi trường vì chuyển nửa bộ DB/journal sẽ làm mất chốt đối soát.

Nếu chỉ diễn tập, giữ app trỏ bộ nguồn nguyên trạng rồi `docker compose start be`. Không để hai bộ producer dùng cùng reserve. Bản restore riêng có thể giữ để kiểm tra; ownership manifest liệt kê đúng DB và prefix sinh ra. Chỉ dọn tài nguyên có namespace/ownership đã xác minh, không xóa volume hoặc tài nguyên nguồn. Khi diễn tập thất bại, lưu record để điều tra rồi khởi động nguồn chỉ sau khi đã kiểm tra nguồn không thay đổi.

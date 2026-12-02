# Tổng hợp dự án TourPay

Ví ngân sách du lịch xuyên biên giới theo nhóm

Phiên bản 1.4  |  Cập nhật tiến độ 02/12/2026

TourPay hỗ trợ nhóm du lịch góp quỹ, theo dõi chi tiêu, phê duyệt thanh toán và quyết toán cuối chuyến. Phiên bản triển khai hướng tới giao dịch bằng token thử nghiệm trên Stellar testnet, trong đó smart contract kiểm soát quỹ và điều kiện chi tiền.

Tài liệu ghi lại các yêu cầu đã được chủ dự án thống nhất, liên kết với bộ thiết kế đã có và xác định công việc cần thực hiện để xây bản demo. Mười quyết định kỹ thuật đã được thống nhất ở trang 11-12; quy tắc chi tiết ở trang 13-15. Trang 17 liệt kê cấu hình còn phải cụ thể hóa. Kiến trúc FE/BE tách riêng, cấu trúc mã nguồn, stack và ba giai đoạn triển khai được cập nhật tại trang 18-22.

## Mục tiêu của bản demo

- Bốn thành viên góp token thử nghiệm vào quỹ; cả nhóm xem được đóng góp và lịch sử chi tiêu.

- Một thành viên tạo yêu cầu chi; hai thành viên khác duyệt trước khi contract cho phép thanh toán.

- Quét QR của cửa hàng demo, trả tiền từ quỹ, đối chiếu token nhận được và chặn thanh toán trùng.

- Cuối chuyến tính phần chi từng người và hoàn quỹ theo đóng góp, chi phí thực tế.

## Tình trạng hiện tại

| Hạng mục | Tình trạng theo công việc đã thực hiện |
| --- | --- |
| Thiết kế web cũ | Tài sản lịch sử, không dùng làm nguồn code giao diện hiện hành. |
| Thiết kế giao diện hiện hành | Chỉ dùng TourPay Mobile - Quỹ du lịch + QR Demo (taFuWMPNXpu50xQrlI26dg), áp dụng cho desktop/mobile/PWA. |
| Backend và cơ sở dữ liệu | Đã có NestJS API, PostgreSQL/Prisma và storage; Mốc 1–8 đã nghiệm thu chức năng; M8 lịch sử/báo cáo/hồ sơ/thông báo và iPhone/PWA được chủ dự án xác nhận ngày 02/12/2026. |
| Contract và token testnet | Đã phát hành DEMOUSD classic asset + SAC trên Stellar testnet; contract ABI6 hỗ trợ góp/chi/QR/quyết toán và đóng quỹ. M8 không deploy lại hoặc đổi tài sản. |

Phạm vi đã chốt: thực hiện giao dịch trên testnet; ngân hàng và MoneyGram tiếp tục mô phỏng. Bản thiết kế Figma là mẫu trải nghiệm, chưa phải ứng dụng đã kết nối blockchain.

Đã chọn phát hành DEMOUSD trên Stellar testnet bằng classic asset kết hợp SAC; tài sản đã được phát hành và dùng trong các bài thử Mốc 2–7. Token thử nghiệm không phải USDC thật và không đại diện cho khoản tiền pháp định đã được bảo chứng.

Tiến độ và bài nghiệm thu mới: [Mốc 8](milestones/08-history-ui-pwa.md), [độ phủ UI và giới hạn Figma](ui-coverage.md), [iPhone/PWA](runbooks/mobile-checklist.md). Chủ dự án đã xác nhận đạt năm nhóm bài thử M8 ngày 02/12/2026, gồm iPhone/PWA và QR; chưa bắt đầu Mốc 9. Giới hạn Figma và điểm nhỏ còn lại được giữ trong biên bản.

# Tám nhóm yêu cầu đã thống nhất

Các phương án dưới đây đã được chủ dự án đồng ý dùng làm định hướng triển khai. Các quyết định kỹ thuật bổ sung đã được chấp thuận và ghi ở trang 11-15; địa chỉ triển khai thực tế sẽ được điền khi tạo môi trường testnet.

| Nhóm | Quyết định | Ý nghĩa khi triển khai |
| --- | --- | --- |
| 1  Mức độ demo | Thực sự chuyển token thử nghiệm trên Stellar testnet. | Chứng minh bằng số dư ví và giao dịch trên explorer, không chỉ thay số trên giao diện. |
| 2  Nơi giữ quỹ | Contract kiểm soát quỹ và điều kiện chi tiền. | Không dùng backend nắm đủ quyền để chuyển tiền ngoài quy tắc contract. |
| 3  Ví và quyền hạn | Mỗi người ký bằng ví riêng. Trưởng nhóm quản lý chuyến đi. | Trưởng nhóm không được tự ý rút tiền hoặc bỏ qua yêu cầu phê duyệt. |
| 4  Phê duyệt | Hai thành viên khác người tạo yêu cầu; mỗi người duyệt một lần. | Người tạo không tự duyệt; một địa chỉ không được tính thành hai lượt. |
| 5  Đóng góp và chia chi | Cho phép góp khác nhau; chi phí chia đều hoặc nhập phần riêng. | Phần đóng góp và phần chịu chi là hai đại lượng khác nhau. |
| 6  Thanh toán QR | QR cửa hàng demo xác định đơn, người nhận, số tiền và hạn dùng. | Một đơn chỉ thanh toán thành công một lần; hết hạn thì không được chi. |
| 7  Hoàn tiền và quyết toán | Phân biệt hoàn ứng với hoàn quỹ cuối chuyến. | Tính theo đóng góp và chi phí thực tế của từng người; không hoàn ứng hai lần. |
| 8  Phạm vi triển khai | Góp quỹ, duyệt chi, trả QR và quyết toán chạy testnet. | Ngân hàng, tỷ giá đối tác và MoneyGram chỉ mô phỏng trong bản demo. |

## Tiêu chí thành công chung

Có thể trình diễn trọn luồng từ ví thành viên vào quỹ, từ quỹ đến ví cửa hàng và hoàn phần dư cuối chuyến; đồng thời chứng minh các thao tác không hợp lệ bị từ chối.

# Vai trò và quy tắc phê duyệt

| Vai trò | Được thực hiện | Giới hạn bắt buộc |
| --- | --- | --- |
| Trưởng nhóm | Tạo và quản lý thông tin chuyến đi, mời người tham gia. | Không được tự rút quỹ hoặc bỏ qua hai lượt duyệt. |
| Thành viên | Góp quỹ, gửi yêu cầu chi, xem lịch sử; duyệt yêu cầu của người khác. | Phải là thành viên hợp lệ; không tự duyệt hoặc duyệt lặp. |
| Cửa hàng demo | Tạo đơn và QR, xem trạng thái nhận token thử nghiệm. | Không được duyệt thay nhóm hoặc sửa yêu cầu đã được chấp thuận. |
| Backend | Phục vụ API, lưu dữ liệu giao diện, theo dõi giao dịch. | Không giữ khóa bí mật của người dùng; không tự xác nhận thay contract. |

## Sáu quy tắc bắt buộc của contract

- Chỉ thành viên hợp lệ mới được tạo và duyệt yêu cầu.

- Người tạo không được tự duyệt. Một địa chỉ ví chỉ được tính một lượt duyệt cho cùng phiên bản yêu cầu.

- Đổi bất kỳ nội dung ảnh hưởng đến tiền phải duyệt lại; phê duyệt cũ và khoản giữ tiền cũ không áp dụng cho phiên bản mới.

- Chưa đủ hai người đồng ý hoặc không đủ số dư thì không được chuyển tiền.

- Yêu cầu đã thanh toán không được thực hiện lại.

- Giao dịch thất bại không được ghi nhận là đã chi.

## Hệ quả đối với thiết kế

Để đáp ứng ngưỡng hai người khác người tạo, một nhóm cần ít nhất ba thành viên đủ điều kiện. Đăng nhập app không thay thế cho việc xác thực quyền gọi contract bằng ví. Cần kiểm tra quyền trên blockchain, không chỉ ẩn nút ở giao diện.

Soroban cung cấp cơ chế ủy quyền qua địa chỉ và chữ ký; TourPay phải tự triển khai quy tắc thành viên và đếm lượt đồng ý. Việc dùng hai lượt duyệt lưu trong contract không đồng nghĩa bắt buộc dùng ví Stellar classic multisig. [S3]

# Kiến trúc và phân chia dữ liệu

Kiến trúc mục tiêu điều chỉnh sơ đồ ban đầu theo quyết định contract giữ quỹ. FE Next.js/PWA gọi REST API NestJS; NestJS dùng Prisma truy cập PostgreSQL và kho S3. Đây là hạ tầng ngoài blockchain. Contract và giao dịch tài sản được thực thi trên Stellar.

Ví cá nhân ký từ FE Next.js/PWA. FE gọi NestJS API; BE dùng Stellar SDK chuẩn bị/theo dõi giao dịch. Giao dịch đã ký được gửi qua RPC tới contract quản lý nhiều quỹ rồi chuyển token tới ví nhận. NestJS dùng Prisma/PostgreSQL và kho S3 cho dữ liệu ngoài chuỗi.

| Lưu trong contract | Lưu trong backend và cơ sở dữ liệu |
| --- | --- |
| Địa chỉ thành viên và quyền thực hiện giao dịch. | Tên hiển thị, ảnh đại diện, mô tả chuyến đi. |
| Đóng góp, yêu cầu chi và các lượt phê duyệt. | Tham chiếu ảnh hóa đơn và tệp đính kèm; tệp có thể đặt ở kho lưu trữ riêng. |
| Trạng thái thanh toán và dữ liệu phục vụ quyết toán. | Thông báo, tìm kiếm, chỉ mục và dữ liệu hỗ trợ giao diện. |

Nguồn dữ liệu quyết định tiền: kết quả giao dịch và trạng thái contract. Bản ghi trong PostgreSQL cần được đối chiếu với blockchain; không dùng trạng thái tự nhập ở backend để cho phép rút tiền.

Đối với một tài sản Stellar classic, Stellar Asset Contract là giao diện để contract tương tác với tài sản đó. Đã chọn DEMOUSD classic asset kết hợp SAC; một contract TourPay quản lý nhiều quỹ theo fund_id. [S2]

# Các luồng nghiệp vụ cốt lõi

## Góp quỹ

Kết nối ví đúng testnet → chọn chuyến đi → nhập số tiền → kiểm tra ví nguồn và tài sản → người góp ký → chờ xác nhận → contract ghi nhận đóng góp và số dư. Khoản góp chỉ thành công khi token đã thực sự chuyển vào nơi giữ quỹ do contract kiểm soát.

## Thanh toán trực tiếp từ quỹ

Thành viên tạo yêu cầu gồm người nhận, số tiền và cách chia → hai thành viên khác duyệt → thực hiện giao dịch → nhận kết quả trên blockchain → cập nhật quỹ, lịch sử và phần chi của người hưởng chi phí.

## Hoàn tiền cá nhân đã ứng trước

Người đã trả bằng tiền cá nhân gửi chứng từ và số tiền → nhóm kiểm tra, duyệt → contract hoàn token thử nghiệm cho người ứng → liên kết khoản hoàn với đúng khoản chi. Hoàn ứng là thanh toán lại khoản người đó đã trả hộ, không phải trả phần quỹ dư cuối chuyến.

## Trạng thái yêu cầu và trạng thái giao dịch

| Trạng thái đề xuất | Ý nghĩa |
| --- | --- |
| Chờ duyệt | Yêu cầu đã được tạo; có 0 hoặc 1 lượt hợp lệ. |
| Đủ duyệt | Hai lượt hợp lệ, đã giữ trước tiền; chưa khẳng định tiền đã chuyển. |
| Đã thanh toán | Giao dịch chuyển tài sản đã thành công và được ghi nhận. |
| Bị từ chối / Đã hủy | Không được thực hiện; giải phóng tiền đã giữ. Sửa phải tạo phiên bản mới. |
| Hết hạn | Không còn đủ điều kiện thực hiện theo hạn của đơn hoặc yêu cầu. |

Nhãn “đang gửi”, “đang chờ xác nhận” hoặc “không xác định kết quả” chủ yếu phục vụ giao diện/backend. Khi mất kết nối sau khi gửi, phải tra giao dịch cũ trước khi cho thử lại; chưa rõ kết quả không đồng nghĩa giao dịch thất bại.

Đã chốt: một lượt từ chối đóng yêu cầu; người tạo được hủy trước thanh toán. Thành viên bất kỳ được thực hiện sau khi đủ duyệt. Yêu cầu thường hết hạn sau 24 giờ; đơn QR sau 15 phút. Chi tiết ở trang 13.

# Luồng QR và cửa hàng demo

QR là cách đưa thông tin một đơn hàng vào app. Cửa hàng ký đăng ký đơn trên contract. QR tham chiếu đơn; app đọc lại dữ liệu on-chain. Contract kiểm tra quyền chi tiền, hạn dùng và ngăn thanh toán lặp.

| Trường cần xác định | Ý nghĩa trong bản demo |
| --- | --- |
| Đơn và cửa hàng | Mã đơn BKK-001; nhận diện Bangkok Café và địa chỉ ví nhận. |
| Số tiền và tài sản | 40 DEMOUSD; xác định đúng tài sản/địa chỉ token, không chỉ nhìn tên hiển thị. |
| Hạn sử dụng | Đơn QR demo có hạn 15 phút; kiểm tra khi duyệt và trước khi thanh toán. |
| Môi trường và phiên bản | Phân biệt testnet và định dạng QR được app hỗ trợ. |

## Hành trình người trả

Quét hoặc tải ảnh QR → xem cửa hàng, đơn và số tiền → chọn quỹ → chọn người chia chi phí → kiểm tra → gửi yêu cầu → hai người khác duyệt → thanh toán → hiển thị biên nhận. Trước khi chi, kiểm tra lại người nhận, số tiền, tài sản, hạn dùng và trạng thái đơn.

## Hành trình cửa hàng

Tạo đơn demo → hiển thị QR → chờ khách thanh toán → theo dõi xác nhận → hiển thị đã nhận 40 DEMOUSD → xem lịch sử. Chỉ giao diện “đã nhận” không đủ làm bằng chứng; bản testnet phải đối chiếu giao dịch và số dư token.

## Tình huống phải xử lý

- QR không hợp lệ hoặc khác mạng: báo lỗi, không tạo giao dịch chi tiền.

- QR hết hạn: không thanh toán; cửa hàng tạo đơn mới hoặc phiên bản đơn mới có nhận diện rõ.

- Đổi số tiền hoặc người nhận: hủy hiệu lực phê duyệt cũ và gửi lại.

- Đơn đã thanh toán: trả về biên nhận cũ; không trừ quỹ hay ghi có cửa hàng thêm lần nữa.

Prototype Figma dùng nút “Quét mã demo” để mô phỏng camera. App thật cần bổ sung đọc QR từ camera/ảnh. Đã chốt đơn do ví cửa hàng đăng ký; định danh bằng địa chỉ cửa hàng + mã đơn trong phạm vi mạng testnet và contract TourPay. Định dạng tuần tự hóa QR cụ thể sẽ được đặc tả trước khi lập trình.

# Mô hình chi phí và quyết toán

Phải theo dõi riêng ba việc: ai đã góp bao nhiêu, ai chịu phần chi nào và ai đã ứng tiền cá nhân. Không coi người bấm thanh toán là người chịu toàn bộ khoản chi.

| Mốc của kịch bản | Tiền vào hoặc ra quỹ | Số dư quỹ |
| --- | --- | --- |
| An, Linh, Minh, Vy góp 100 mỗi người | +400 | 400 |
| Quỹ thanh toán khách sạn | -120 | 280 |
| Hoàn cho Minh bữa tối đã ứng | -40 | 240 |
| Trả QR Bangkok Café BKK-001 | -40 | 200 |
| Hoàn phần dư 50 cho mỗi người | -200 | 0 |

Đơn vị: DEMOUSD trên testnet. Tổng chi được chia trong ví dụ là 200, mỗi người chịu 50. Minh đã nhận lại 40 tiền ứng trước ở mốc riêng; không cộng 40 đó thêm lần nữa vào khoản hoàn quỹ cuối chuyến. Ví dụ bỏ qua phí mạng.

## Công thức sau khi hoàn ứng đã được xử lý đủ

Tiền nhận lại của người i = Tổng đóng góp của i - Tổng chi phí được phân bổ cho i. Số âm là khoản người đó còn phải thanh toán thêm, không phải một khoản “hoàn tiền âm”.

| Thành viên | Đã góp | Phần chi | Nhận lại |
| --- | --- | --- | --- |
| An | 160 | 50 | 110 |
| Linh | 100 | 50 | 50 |
| Minh | 80 | 50 | 30 |
| Vy | 60 | 50 | 10 |
| Tổng | 400 | 200 | 200 |

Bảng trên minh họa góp khác nhau nhưng chia chi phí đều. Nếu chia riêng theo từng khoản, cộng các phần đã phân bổ để ra tổng chi phí của mỗi người. Chia theo cent; phần cent dư phân bổ theo thứ tự thành viên cố định. Khoản thiếu phải được người đó ký nộp riêng theo phương án quyết toán đã khóa, không ghi lại thành đóng góp mới.

Kết thúc chuyến: hoàn ứng đầy đủ, xử lý yêu cầu còn mở và khóa phát sinh chi; tất cả thành viên xác nhận phương án; thu đủ khoản thiếu rồi theo dõi từng khoản hoàn. Nếu một khoản hoàn lỗi thì chỉ xử lý khoản chưa thành công; không hoàn lại cho những người đã nhận.

# Thiết kế mã nguồn smart contract

lib.rs chứa logic contract: dữ liệu, kiểm tra quyền, tạo và duyệt yêu cầu, chuyển tài sản và cập nhật kết quả. Cargo.toml khai báo cấu hình/thư viện; kiểm thử xác nhận quy tắc; bản build tạo mã để deploy. Chưa có mã contract TourPay được triển khai. [S1]

| Nhóm hàm dự kiến | Trách nhiệm cần đáp ứng |
| --- | --- |
| Tạo quỹ và thành viên | Tạo nhận diện quỹ, liên kết thành viên và quy tắc phê duyệt. |
| Góp quỹ | Xác thực người góp, chuyển token vào quỹ, ghi nhận đóng góp. |
| Tạo yêu cầu chi | Lưu người tạo, người nhận, tài sản, số tiền, các phần chia và nhận diện đơn. |
| Duyệt hoặc từ chối | Kiểm tra tư cách người duyệt, cấm tự duyệt và duyệt lặp. |
| Sửa hoặc hủy yêu cầu | Đảm bảo nội dung thay đổi không dùng lại phê duyệt cũ. |
| Thực hiện thanh toán | Kiểm tra đủ duyệt, số dư, hạn và chống trả trùng; chuyển tài sản và ghi nhận kết quả. |
| Quyết toán và hoàn quỹ | Xác định nghĩa vụ từng người, duyệt phương án, theo dõi các khoản hoàn. |
| Đọc dữ liệu và sự kiện | Cho app tra quỹ, đóng góp, yêu cầu, người duyệt và giao dịch để đối chiếu. |

## Các nhóm dữ liệu dự kiến

Quỹ và thành viên; tài sản chấp nhận; đóng góp từng ví; yêu cầu và phiên bản nội dung; tập địa chỉ đã duyệt; chi phí phân bổ; đơn đã thanh toán; phương án quyết toán và các khoản hoàn. Đây là nhóm dữ liệu đề xuất, chưa phải schema hoặc API cuối cùng.

## Điều kiện kỹ thuật cần kiểm chứng

- Số tiền dùng đơn vị nguyên nhỏ nhất theo độ chính xác của tài sản; không dùng số thực cho tính tiền.

- Xác thực địa chỉ gọi; kiểm tra cả quyền đọc/ghi nhạy cảm và quyền thay cấu hình. [S3]

- Không đánh dấu đã chi nếu chuyển tài sản lỗi; ghi nhận và chuyển tiền phải nhất quán trong giao dịch.

- Số dư thực tế phải đủ bảo đảm cho các quỹ và khoản hoàn đang được quản lý.

# Phạm vi giao diện và kế hoạch triển khai

## Những nhóm chức năng cần nối với app

Onboarding và ví; danh sách và tổng quan chuyến đi; thành viên và đóng góp; quỹ và giao dịch; chi tiêu/hóa đơn/chia chi phí; phê duyệt; QR và cửa hàng demo; báo cáo/quyết toán; thông báo/hồ sơ/cài đặt. Nhánh ngân hàng và MoneyGram hiển thị rõ là mô phỏng.

Nguồn giao diện duy nhất: TourPay Mobile - Quỹ du lịch + QR Demo (taFuWMPNXpu50xQrlI26dg), điểm bắt đầu 2:478. Một FE responsive áp dụng cùng thiết kế cho desktop/mobile/PWA; desktop điều chỉnh bố cục theo màn hình rộng, giữ thành phần, màu sắc và luồng của bản này. Không dùng bản Figma web cũ. Màu #1033FF, nền trắng/xanh nhạt, font Be Vietnam Pro theo định hướng thiết kế.

## Trách nhiệm backend dự kiến

- Phục vụ hồ sơ/chuyến đi, quản lý tệp, thông báo, tạo và tra cứu đơn demo.

- Chuẩn bị yêu cầu giao dịch, theo dõi trạng thái và đồng bộ sự kiện on-chain; không giữ khóa người dùng.

- Liên kết mã yêu cầu nội bộ với contract, transaction hash và kết quả để đối chiếu, chống xử lý lặp.

## Các mốc thực hiện

| Mốc | Kết quả cần có |
| --- | --- |
| 1  Cụ thể hóa thiết kế đã chốt | Đã chọn tài sản, mô hình quỹ, quyền và quyết toán; tiếp theo đặc tả API/schema và cấu hình. |
| 2  Contract và kiểm thử | Viết lib.rs và kiểm thử các quy tắc quyền, duyệt, số dư, chuyển token và trả trùng. |
| 3  Testnet đầu cuối | Tạo ví/tài sản demo, deploy, góp quỹ và chuyển token thật trên mạng thử nghiệm. |
| 4  Backend và app | Nối các màn Figma với API, ví, contract, kho hóa đơn và lịch sử giao dịch. |
| 5  QR và đối soát | App đọc QR; cửa hàng tạo đơn; chứng minh nhận token đúng một lần. |
| 6  Quyết toán và bàn giao | Hoàn quỹ, kiểm tra nhánh lỗi, ghi README, lưu Contract ID và bằng chứng explorer. |

Đã chốt Next.js + TypeScript/PWA, Tailwind CSS và TanStack Query ở FE; REST API NestJS + TypeScript ở BE; PostgreSQL + Prisma và kho S3; Rust/Soroban trên Stellar testnet. Endpoint RPC, nhà cung cấp kho tệp và môi trường deploy cụ thể sẽ được cấu hình khi triển khai. Không ấn định thời gian hoàn thành khi chưa đánh giá các hạng mục này.

# Tiêu chí kiểm thử và nghiệm thu

Các tình huống dưới đây là yêu cầu kiểm thử cho bản triển khai tương lai; không phải danh sách kiểm thử blockchain đã chạy. Prototype hiện chỉ đã được bấm thử các luồng giao diện trong phạm vi cuộc trao đổi.

| Mã | Tình huống | Kết quả mong đợi |
| --- | --- | --- |
| T01 | Góp 100 từ từng ví của bốn người. | Quỹ nhận 400 token; đóng góp gắn đúng địa chỉ. |
| T02 | Góp 0 hoặc số tiền không hợp lệ. | Bị từ chối; không đổi số dư. |
| T03 | Ví ngoài nhóm tạo hoặc duyệt chi. | Bị từ chối theo quyền thành viên. |
| T04 | Người tạo tự duyệt yêu cầu. | Không được tính lượt duyệt. |
| T05 | Một người duyệt hai lần. | Chỉ tối đa một lượt hợp lệ. |
| T06 | Chỉ có một lượt đồng ý. | Không thể thanh toán. |
| T07 | Hai người khác người tạo đồng ý. | Đủ điều kiện duyệt; vẫn kiểm tra số dư và đơn. |
| T08 | Sửa số tiền hoặc người nhận. | Yêu cầu nội dung mới phải được duyệt lại. |
| T09 | Tổng phần chia khác số tiền chi. | Bị từ chối; không ghi chi phí sai. |
| T10 | Không đủ tiền hoặc chuyển token lỗi. | Không ghi đã chi; không thanh toán một phần ngoài dự kiến. |
| T11 | QR sai mạng, sai tài sản hoặc hết hạn. | Không thực hiện chuyển token. |
| T12 | QR BKK-001 được trả thành công. | Quỹ 240 xuống 200; cửa hàng tăng 40. |
| T13 | Gửi lại hoặc quét lại cùng đơn đã trả. | Không trả thêm; trả về trạng thái/biên nhận cũ. |
| T14 | Mất kết nối sau khi gửi giao dịch. | Tra lại kết quả cũ trước khi thử; không tự gửi trùng. |
| T15 | Hoàn ứng và quyết toán cuối chuyến. | Minh được hoàn ứng đúng một lần; hoàn quỹ theo phần chi. |
| T16 | Một khoản hoàn thất bại. | Chỉ xử lý lại khoản chưa hoàn; không trả trùng. |
| T17 | Hai quỹ cùng hoạt động. | Chi của nhóm này không sử dụng số dư nhóm khác. |
| T18 | Backend cập nhật chậm hoặc báo sai. | Kết quả kiểm soát tiền vẫn theo trạng thái on-chain. |

# Quyết định kỹ thuật đã thống nhất (1/2)

Mười quyết định đã được chấp thuận tại phiên bản 1.1. Phiên bản 1.2 cập nhật mục App và backend theo kiến trúc FE Next.js/PWA, BE NestJS riêng; các quy tắc kiểm soát tiền tiếp tục có hiệu lực.

| Mục | Phương án đã chốt | Lý do |
| --- | --- | --- |
| 1  Tài sản demo | DEMOUSD trên Stellar testnet; classic asset kết hợp SAC. Chuẩn bị token cho 4 ví thành viên và 1 ví cửa hàng. Độ chính xác tài sản: 7 chữ số thập phân. | Dùng cơ chế tài sản có sẵn, tập trung viết nghiệp vụ TourPay. Ví thành viên/cửa hàng cần được chuẩn bị để nhận tài sản. [S2] |
| 2  Triển khai quỹ | Một contract TourPay quản lý nhiều quỹ. Mỗi fund_id có thành viên, số dư, phần tiền giữ trước và yêu cầu chi riêng. Giới hạn 3-10 thành viên/quỹ; demo 4 người. | Thuận tiện triển khai và chống trả trùng đơn trên toàn contract; bắt buộc cách ly số dư giữa các quỹ. |
| 3  Thành viên và quản trị | Trưởng nhóm mời; người được mời ký xác nhận. Khóa danh sách khi kích hoạt quỹ, trước lần góp đầu tiên. Không có quyền quản trị rút tiền hoặc nâng cấp contract đang giữ quỹ trong demo. | Không thay thành viên giữa phê duyệt/quyết toán; trưởng nhóm không có quyền vượt quy tắc chi tiền. |
| 4  Người duyệt | Thành viên trong danh sách đã khóa, trừ người tạo. Hai ví khác nhau ký đúng phiên bản. Không yêu cầu mức góp tối thiểu để có quyền duyệt. | Quyền biểu quyết không phụ thuộc góp nhiều hay ít. Contract xác thực chữ ký và tư cách thành viên. [S3] |
| 5  Từ chối và thực hiện | Một lượt từ chối đóng yêu cầu thành Bị từ chối. Người tạo được hủy trước thanh toán. Sửa tạo phiên bản mới và duyệt lại. Bất kỳ thành viên nào được thực hiện khi đủ duyệt. | Không có trạng thái vừa được duyệt vừa bị từ chối; người thực hiện không được thay nội dung đã duyệt. |

Đây là quyết định về thiết kế; chưa đồng nghĩa đã phát hành DEMOUSD, tạo ví, lập trình hay deploy contract. Contract ID, issuer và địa chỉ ví thực tế sẽ được ghi lại khi triển khai.

# Quyết định kỹ thuật đã thống nhất (2/2)

| Mục | Phương án đã chốt | Lý do |
| --- | --- | --- |
| 6  Yêu cầu đồng thời | Giữ trước tiền khi đạt lượt duyệt thứ hai. Thiếu tiền khả dụng thì lượt duyệt cuối chưa hoàn tất. Hủy, từ chối hoặc hết hạn phải giải phóng tiền giữ trước. | Không cho hai yêu cầu cùng sử dụng một phần số dư; cần xử lý giải phóng khi contract được gọi, không chờ backend tự sửa số dư. |
| 7  Quyết toán | Hoàn ứng đủ; xử lý hết yêu cầu còn mở; khóa chi mới; tính phần nhận/nộp. Tất cả thành viên xác nhận cùng phương án. Thu đủ khoản thiếu trước khi hoàn quỹ. | Tách đóng góp, chi phí và hoàn ứng; không tự động trích ví cá nhân. Một người chưa xác nhận sẽ khiến quyết toán chờ. |
| 8  QR và cửa hàng | Ví cửa hàng ký đăng ký đơn trên contract. QR tham chiếu đơn. Đơn khóa người nhận, tài sản, số tiền và hạn dùng; chỉ trả thành công một lần trên toàn contract. | Chống sửa QR để đổi người nhận; cùng đơn không thể được trả lại từ quỹ khác. |
| 9  Phí và vận hành | Cấp XLM test cho từng ví để tự trả phí. Phí mạng tách khỏi DEMOUSD/chi phí du lịch. Có tác vụ theo dõi, gia hạn và phục hồi dữ liệu contract. | Bản đầu không cần tài trợ phí. Dữ liệu tài chính và dấu đơn đã trả dùng lưu trữ bền vững, quản lý thời hạn. [S4] |
| 10  App và backend | FE Next.js + TypeScript/PWA, Tailwind CSS, TanStack Query. BE NestJS + TypeScript cung cấp REST API chung. PostgreSQL + Prisma; kho S3. Rust/Soroban và Stellar SDK tích hợp blockchain. | Một FE cho desktop/mobile; NestJS là API nghiệp vụ dùng chung. PWA thêm ra màn hình chính. Redis/BullMQ bổ sung khi cần. [S5, S6] |

## Ranh giới quyền kiểm soát tiền

Backend chuẩn bị giao dịch và đồng bộ kết quả; ví người dùng ký; contract kiểm tra quyền và chuyển token. Không dùng khóa backend để thay chữ ký thành viên hoặc bỏ qua phê duyệt. Giao diện chỉ cập nhật đã chi theo kết quả thành công on-chain.

# Quy tắc phê duyệt và giữ trước tiền

- Mỗi lần tạo, duyệt, từ chối, hủy hoặc thực hiện chi đều xác thực ví và kiểm tra quyền trong contract.

- Hai lượt đồng ý thuộc hai địa chỉ khác nhau, đều khác người tạo; một ví chỉ được tính một lần cho cùng phiên bản yêu cầu.

- Phê duyệt gắn với quỹ, token, số tiền, người nhận, cách chia chi phí, đơn QR và hạn dùng. Thay đổi bất kỳ nội dung nào ở trên phải tạo phiên bản mới, bỏ phê duyệt cũ và giải phóng tiền giữ trước.

- Yêu cầu thường hết hạn sau 24 giờ; đơn QR demo sau 15 phút. Contract kiểm tra hạn khi duyệt và khi thực hiện chi. Hết hạn phải chặn chuyển tiền và cho giải phóng tiền giữ trước.

- Khi nhận lượt duyệt thứ hai, contract kiểm tra và giữ trước đủ tiền. Nếu thiếu tiền khả dụng thì lượt duyệt cuối chưa hoàn tất, không ghi trạng thái Đủ duyệt.

- Một lượt từ chối đóng yêu cầu. Người tạo được hủy trước thanh toán. Bất kỳ thành viên nào cũng có thể thực hiện yêu cầu đủ duyệt; không được sửa nội dung khi thực hiện.

- Chỉ đánh dấu Đã thanh toán khi chuyển token thành công. Nếu giao dịch lỗi, không ghi đã chi; trạng thái và chuyển tiền phải nhất quán trong cùng giao dịch.

## Ví dụ số dư khả dụng

Quỹ có 100 DEMOUSD. Yêu cầu A trị giá 80 đạt hai lượt duyệt và giữ trước 80. Tiền khả dụng còn 20, nên yêu cầu B trị giá 40 chưa thể hoàn tất duyệt. A bị hủy hoặc hết hạn thì 80 được giải phóng; A thành công thì chuyển 80 và tất toán khoản giữ, không trừ hai lần.

## Trạng thái trên giao diện và đối soát

Đang gửi/đang xử lý không có nghĩa đã thanh toán. Khi mất kết nối, tra transaction hash và kết quả cũ trước khi thử lại. Không gửi lại chỉ vì app chưa nhận phản hồi.

## Giới hạn nhận diện thành viên

Hai ví khác nhau không chứng minh hai người khác nhau. Demo gắn mỗi tài khoản thành viên với một ví, chuẩn bị bốn người dùng riêng. Không tuyên bố contract phát hiện được một người đang giữ nhiều ví.

# Quyết toán và quy tắc tính tiền đã chốt

## 1. Một khoản chi chỉ được phân bổ một lần

Minh ứng trước 40: ghi nhận khoản chi và phần chịu chi của từng người một lần. Quỹ hoàn Minh 40 là trả khoản đã ứng, không phát sinh thêm 40 chi phí. Chỉ bắt đầu quyết toán sau khi hoàn ứng đầy đủ.

## 2. Số nguyên và phân bổ phần lẻ

DEMOUSD có độ chính xác 7 chữ số thập phân. Giao diện bản đầu nhận số tiền đến 2 chữ số; contract kiểm tra ràng buộc tương ứng và không dùng số thực. Chia theo cent; phần cent dư phân bổ theo thứ tự thành viên cố định. Tổng phần chia luôn bằng số tiền của khoản chi.

Ví dụ chia đều 10,00 cho ba người: 3,34 + 3,33 + 3,33 = 10,00. Người nhận cent dư xác định theo thứ tự đã khóa của nhóm, không theo thứ tự bấm duyệt. Mỗi 0,01 DEMOUSD tương ứng 100.000 đơn vị nhỏ nhất.

## 3. Khóa phương án và xác nhận của tất cả thành viên

Xử lý hết yêu cầu mở → khóa phát sinh chi mới → tính số nhận/nộp theo đóng góp và chi phí đã phân bổ → tất cả thành viên ký xác nhận cùng phương án quyết toán. Không sửa phương án đã được xác nhận mà vẫn giữ các xác nhận cũ.

Số ròng từng người = tổng đóng góp - tổng phần chi. Số dương được nhận lại; số âm phải nộp thêm. Công thức áp dụng sau khi hoàn ứng đã xử lý đủ, không cộng khoản ứng hoặc khoản hoàn ứng thêm lần nữa.

## 4. Thu khoản thiếu rồi mới hoàn quỹ

Người còn nợ chủ động ký nộp đúng nghĩa vụ. Lưu khoản nộp quyết toán riêng theo phương án đã khóa, không ghi thành đóng góp mới rồi tính lại toàn bộ. Chỉ bắt đầu hoàn quỹ khi đã thu đủ các khoản thiếu.

## 5. Theo dõi từng khoản hoàn

Mỗi thành viên có trạng thái khoản hoàn riêng. Khoản đã thành công không được thực hiện lại; khoản lỗi chỉ thử lại phần chưa thành công. Đóng quỹ khi mọi nghĩa vụ đã hoàn tất.

Xác nhận quyết toán của tất cả thành viên đã được chấp thuận; khác với ngưỡng hai người cho từng khoản chi. Nếu một người chưa xác nhận, quyết toán chờ. Trưởng nhóm không có quyền bỏ qua hoặc tự trích thêm tiền từ ví người đó.

# QR, đơn hàng và vận hành an toàn

## Định danh đơn và dữ liệu có thẩm quyền

Trong phạm vi mạng testnet và contract TourPay, đơn được định danh duy nhất bằng địa chỉ cửa hàng + mã đơn. Ví cửa hàng ký đăng ký đơn trên contract, ràng buộc địa chỉ nhận, DEMOUSD/SAC, số tiền và hạn dùng. QR chứa tham chiếu; app đọc và hiển thị nội dung từ contract để người trả kiểm tra.

## Kiểm tra trong giao dịch thanh toán

- Kiểm tra đúng mạng/contract, đơn tồn tại, đúng cửa hàng/người nhận, token và số tiền, chưa hết hạn và chưa thanh toán.

- Kiểm tra quỹ và thành viên hợp lệ, hai lượt duyệt đúng phiên bản, tiền giữ trước và số dư đáp ứng.

- Chuyển token và đánh dấu đơn đã trả trong cùng giao dịch thành công. Thử lại từ cùng quỹ hoặc quỹ khác đều không tạo lần thanh toán thứ hai.

- Mã đơn mới là đơn mới; cửa hàng không được đổi nội dung đơn cũ để tái sử dụng phê duyệt hoặc dấu đã thanh toán.

## Hạn dùng và thời hạn lưu trữ là hai việc khác nhau

Hạn dùng QR được lưu thành trường thời gian riêng và kiểm tra trong contract. Không dùng TTL của dữ liệu để xác định quyền thanh toán. Dấu đơn đã trả và dữ liệu tiền dùng persistent storage; lưu trữ hết hạn không được làm một đơn đã trả trở lại thành đơn chưa trả. [S4]

## Phí và công việc vận hành

Mỗi ví được cấp XLM test để trả phí; DEMOUSD dùng cho góp/chi/hoàn quỹ. Phí mạng và phí tài nguyên được theo dõi riêng. Có tác vụ kiểm tra TTL, gia hạn và phục hồi dữ liệu contract khi cần; các tác vụ này không có quyền thay phê duyệt hoặc rút quỹ.

## Vai trò backend

Backend lưu hồ sơ, chỉ mục đơn, transaction hash và thông báo; đối soát với blockchain. Chỉ ghi cửa hàng đã nhận tiền khi giao dịch chuyển token thành công. Khóa bí mật người dùng không được lưu tại backend.

# Kiểm thử bổ sung cho quyết định mới

Bổ sung cho T01-T18 ở trang 10. Đây là tiêu chí nghiệm thu dự kiến, chưa phải kết quả kiểm thử đã chạy trên blockchain.

| Mã | Tình huống | Kết quả mong đợi |
| --- | --- | --- |
| T19 | Kích hoạt quỹ ngoài giới hạn 3-10 người hoặc chưa đủ xác nhận tham gia. | Không kích hoạt; chưa cho góp trước khi khóa danh sách hợp lệ. |
| T20 | Thay/xóa thành viên sau kích hoạt; dùng quyền trưởng nhóm để rút tiền. | Bị từ chối; không có đường bỏ qua phê duyệt hoặc nâng cấp khi đang giữ quỹ. |
| T21 | Thành viên chưa góp tiền duyệt yêu cầu của người khác. | Được duyệt nếu thuộc danh sách hợp lệ; không có ngưỡng góp tối thiểu. |
| T22 | Đổi phần chia, token, quỹ, mã đơn hoặc hạn dùng. | Phiên bản mới không kế thừa phê duyệt; giải phóng khoản giữ trước cũ. |
| T23 | Quỹ 100; A giữ 80; B trị giá 40 nhận lượt duyệt cuối. | A giữ 80, còn 20 khả dụng; lượt duyệt cuối của B chưa hoàn tất. |
| T24 | Yêu cầu đã giữ tiền bị hủy, từ chối hoặc hết hạn. | Không chuyển tiền; giải phóng khoản giữ khi xử lý trạng thái. |
| T25 | Yêu cầu thường quá 24 giờ hoặc QR quá 15 phút. | Không được duyệt/thực hiện chi sau hạn, kể cả còn đủ tiền. |
| T26 | Thành viên khác người tạo bấm thực hiện yêu cầu đủ duyệt. | Được thực hiện đúng nội dung đã chốt, không thay người nhận hoặc số tiền. |
| T27 | Một đơn QR được trả từ hai fund_id khác nhau. | Chỉ một lần thành công trên toàn contract. |
| T28 | Chia 10,00 cho ba người; nhập số tiền vượt 2 chữ số thập phân. | Chia 3,34/3,33/3,33 theo thứ tự cố định; từ chối đầu vào vượt quy tắc. |
| T29 | Quyết toán thiếu xác nhận hoặc chưa thu đủ khoản nợ. | Chưa hoàn quỹ; không trích ví tự động, không tính khoản nộp thành góp mới. |
| T30 | Gia hạn/phục hồi dữ liệu rồi thanh toán lại đơn cũ. | Dấu đã trả vẫn có hiệu lực; không thể trả trùng sau phục hồi. |

# Cấu hình triển khai và quản lý phiên bản

Các định hướng nghiệp vụ và mười lựa chọn kỹ thuật đã được chốt. Những mục dưới đây là thông tin triển khai cần điền hoặc đặc tả khi viết code; không đưa các quyết định đã duyệt trở lại trạng thái còn mở.

| Hạng mục | Công việc còn phải cụ thể hóa |
| --- | --- |
| Môi trường testnet | Ghi network passphrase, RPC endpoint, issuer DEMOUSD, SAC ID, TourPay Contract ID và địa chỉ các ví demo. Không điền địa chỉ giả như thể đã deploy. |
| Ví và cấp token | Chọn SDK tích hợp ví, chuẩn bị trustline/tài sản cho ví demo và XLM test. Khóa issuer/vận hành tách khỏi khóa thành viên; không đưa secret vào repo. |
| API và schema | Đặc tả tên hàm/tham số, khóa lưu trữ fund_id, phiên bản yêu cầu, khoản giữ, đơn cửa hàng và phương án quyết toán; định dạng QR tuần tự hóa. |
| Backend và lưu trữ | Chọn nơi deploy FE Next.js, BE NestJS, PostgreSQL và kho S3; cấu hình API URL/CORS, phiên, quyền tệp, tác vụ đồng bộ và TTL. Redis/BullMQ khi cần. |
| Vận hành | Ghi quy trình gia hạn/phục hồi, tra giao dịch chưa rõ kết quả, đối soát nhiều quỹ; lưu bằng chứng explorer khi triển khai. |

## Lịch sử cập nhật tài liệu

1.0: tổng hợp yêu cầu. 1.1: chốt nghiệp vụ và T01-T30. 1.2: tách FE Next.js/PWA, BE NestJS và cập nhật stack. 1.3: chỉ dùng Figma TourPay Mobile (taFuWMPNXpu50xQrlI26dg) cho desktop/mobile/PWA, loại bản web cũ khỏi nguồn coding. Chưa khởi tạo mã nguồn hoặc deploy sản phẩm.

## Nguồn kỹ thuật bổ sung

[S4  Persistent storage trên Stellar](https://developers.stellar.org/docs/build/guides/storage/use-persistent)

[S5  PWA với Next.js](https://nextjs.org/docs/app/guides/progressive-web-apps)

[S6  NestJS - backend API](https://docs.nestjs.com/)

# Cấu trúc dự án TourPay đã thống nhất

Một repository chứa FE, BE, smart contract, gói dùng chung, hạ tầng và tài liệu. Cây dưới đây là cấu trúc mục tiêu khi bắt đầu lập trình, chưa phải các thư mục ứng dụng đã được khởi tạo.

```text
tourpay/
|-- fe/                         # Next.js + TypeScript + PWA
|   |-- public/
|   |   |-- icons/
|   |   `-- manifest.json
|   |-- src/
|   |   |-- app/
|   |   |-- components/
|   |   |-- features/
|   |   |-- services/
|   |   `-- hooks/
|   |-- package.json
|   `-- ...
|-- be/                         # NestJS REST API
|   |-- src/
|   |   |-- modules/
|   |   |-- database/
|   |   |-- blockchain/
|   |   |-- storage/
|   |   |-- queue/
|   |   |-- common/
|   |   `-- main.ts
|   |-- prisma/
|   |   `-- schema.prisma
|   |-- package.json
|   `-- ...
|-- contracts/
|   `-- tourpay/                # Rust + Soroban
|       |-- src/
|       |   `-- lib.rs
|       |-- Cargo.toml
|       `-- ...
|-- packages/
|   |-- shared-types/
|   `-- validators/
|-- infrastructure/
|   `-- docker/
|-- docs/
|-- docker-compose.yml
|-- package.json
`-- README.md
```

Các đường dẫn thể hiện quy ước tổ chức; phiên bản công cụ, cấu hình workspace và lệnh chạy sẽ được khóa khi khởi tạo. queue/ là vị trí dự kiến, không có nghĩa Redis/BullMQ bắt buộc chạy ngay.

# Trách nhiệm từng phần trong repository

| Khu vực | Vai trò và phạm vi |
| --- | --- |
| fe/ | Một Next.js app responsive cho desktop/mobile, TypeScript, Tailwind CSS; PWA có manifest và icons. Không tách hai frontend theo thiết bị. |
| fe/src/app, components, features | app: route/layout; components: UI dùng chung; features: màn hình và nghiệp vụ giao diện theo chức năng. |
| fe/src/services, hooks | services: HTTP client/NestJS API và adapter ví; hooks: TanStack Query, mutation và logic UI dùng lại. Không truy cập Prisma/PostgreSQL từ trình duyệt. |
| be/src/modules | REST API và nghiệp vụ ngoài chuỗi: phiên/người dùng, chuyến đi, thành viên, hồ sơ chi, hóa đơn, cửa hàng và thông báo; đối chiếu quyền với contract khi liên quan tiền. |
| be/src/database, prisma | Prisma client/provider, schema và migration PostgreSQL. Ghi schema.prisma theo cấu trúc mục tiêu; khóa phiên bản Prisma tương thích khi khởi tạo. |
| be/src/blockchain | Stellar SDK: chuẩn bị giao dịch, đọc contract/số dư, gửi giao dịch đã ký, theo dõi và đồng bộ kết quả on-chain. |
| be/src/storage, queue, common | storage: adapter S3; queue: tác vụ nền/retry khi cần; common: cấu hình, guard, filter và tiện ích dùng chung. main.ts khởi động API. |
| contracts/tourpay/ | lib.rs và các module Rust/Soroban: góp quỹ, phê duyệt, giữ tiền, thanh toán QR và quyết toán. Cargo.toml khai báo build/thư viện. |
| packages/ | shared-types: DTO/kiểu dữ liệu FE-BE; validators: quy tắc kiểm tra đầu vào dùng chung. Contract vẫn phải kiểm tra lại mọi điều kiện tiền và quyền. |
| infrastructure/, tệp gốc | docker/: cấu hình đóng gói; docker-compose.yml: môi trường dev; package.json gốc: workspace/scripts; README.md gốc: hướng dẫn cài/chạy. docs/: yêu cầu và thiết kế. |

NestJS là API nghiệp vụ chính dùng chung cho desktop/mobile. Next.js Route Handlers không còn là backend nghiệp vụ theo quyết định 1.2. Trang này mô tả vị trí trách nhiệm, không xác nhận scaffold đã tồn tại.

# Stack công nghệ và mức độ sử dụng

| Thành phần | Công nghệ | Vai trò / thời điểm |
| --- | --- | --- |
| Frontend | Next.js + TypeScript | Một ứng dụng cho desktop/mobile; xây từ giai đoạn 1. |
| UI | Tailwind CSS | Responsive theo thiết kế Figma; giai đoạn 1. |
| Dữ liệu API ở FE | TanStack Query | Gọi REST API NestJS, quản lý cache/server state, refetch và mutation; giai đoạn 1. [S7] |
| Mobile | PWA | Cài lên màn hình chính, manifest/icons; không tạo ứng dụng mobile riêng ở bản đầu. |
| Backend | NestJS + TypeScript | REST API chung, xử lý nghiệp vụ ngoài chuỗi và tích hợp; giai đoạn 1. [S6] |
| Database / ORM | PostgreSQL + Prisma | Lưu dữ liệu ngoài chuỗi, schema, query và migration; giai đoạn 1. [S8] |
| Smart contract | Rust + Soroban | Kiểm soát quỹ/giao dịch trên Stellar testnet; nền tảng và kiểm thử từ đầu. |
| Blockchain integration | Stellar SDK | BE chuẩn bị/gửi/theo dõi giao dịch; ví người dùng ký. Nối hoàn chỉnh giai đoạn 2. |
| File storage | S3-compatible storage | Hóa đơn, ảnh, tệp đính kèm; tích hợp giai đoạn 2. |
| Containerization | Docker + Docker Compose | Đóng gói FE/BE; môi trường dev API/database và dịch vụ liên quan; giai đoạn 1. |
| Queue | Redis + BullMQ | Khi cần xử lý nền, retry, thông báo/đồng bộ; không bắt buộc bản đầu. [S9] |
| Tự động hóa / vận hành | GitHub Actions, monitoring/logging | CI/CD, worker riêng và giám sát nâng cao bổ sung giai đoạn 3 khi cần. |

## Ví dụ gọi API và cache

Mở danh sách chuyến đi → TanStack Query gọi NestJS → Prisma đọc PostgreSQL → trả dữ liệu và lưu cache tại FE. Sau thao tác thành công, làm mới dữ liệu liên quan. Cache hoặc optimistic UI không được dùng làm bằng chứng đã chuyển tiền. [S7]

[S7  TanStack Query - quản lý server state](https://tanstack.com/query/latest)

# Luồng giao dịch và phân chia lưu trữ

## Sáu bước tích hợp blockchain

- 1. FE gửi yêu cầu thanh toán đến NestJS API, gồm tham chiếu quỹ/đơn và dữ liệu cần thiết.

- 2. BE kiểm tra đầu vào/phiên, đọc trạng thái liên quan và dùng Stellar SDK chuẩn bị giao dịch. Contract vẫn là nơi quyết định cuối cùng về quyền và tiền.

- 3. FE hiển thị nội dung để người dùng kiểm tra và chuyển yêu cầu ký sang ví cá nhân. Private key không được đưa cho BE.

- 4. Giao dịch đã ký được gửi lên Stellar qua đường gửi đã thống nhất. Không thay nội dung sau khi ký; mỗi lần duyệt và thực hiện phải tuân thủ contract.

- 5. BE theo dõi transaction hash, xác minh kết quả on-chain và sự kiện contract; nếu chưa rõ kết quả thì đối soát trước khi thử lại.

- 6. Sau khi xác minh, BE cập nhật chỉ mục/trạng thái PostgreSQL và trả kết quả để FE làm mới dữ liệu. Chỉ báo Đã thanh toán khi chuyển token thành công.

## PostgreSQL, Prisma và S3

| Dữ liệu | Nơi lưu / trách nhiệm |
| --- | --- |
| Users, trips, hồ sơ members | PostgreSQL qua Prisma: hồ sơ, mô tả và dữ liệu hỗ trợ giao diện. Tư cách thành viên có quyền chi vẫn theo contract. |
| Contributions, expenses, approvals, payments | Có thể có bảng PostgreSQL để lập chỉ mục/hiển thị, kèm fund_id, request/version, transaction hash và trạng thái đồng bộ. Số liệu tiền/quyền/duyệt có thẩm quyền ở contract. |
| Hóa đơn, ảnh, tệp đính kèm | Nội dung tệp ở S3-compatible storage; PostgreSQL lưu object key, loại tệp, chủ sở hữu và tham chiếu, không lưu khóa bí mật ví. |
| Tác vụ đồng bộ / thông báo | Bản đầu cần có cơ chế theo dõi/đối soát. Redis + BullMQ và worker riêng chỉ bổ sung khi cần; retry không được gây chuyển tiền hai lần. |

NestJS/Prisma xử lý dữ liệu ngoài chuỗi; không ghi một lượt duyệt trong database rồi coi như contract đã chấp thuận. Queue cũng không được tự ký thay người dùng hoặc vượt ngưỡng phê duyệt.

[S8  Prisma ORM và PostgreSQL](https://www.prisma.io/docs/prisma-orm/quickstart/postgresql)

[S9  NestJS Queues - Redis và BullMQ](https://docs.nestjs.com/techniques/queues)

# Ba giai đoạn triển khai và nghiệm thu

## Giai đoạn 1 - Xây dựng nền tảng

Tổ chức repository fe/, be/, contracts/, packages/, infrastructure/, docs/. Khởi tạo Next.js + TypeScript, Tailwind CSS, PWA, TanStack Query; NestJS + TypeScript; PostgreSQL + Prisma; Rust/Soroban, Stellar SDK và Docker/Compose.

Đầu ra: FE gọi được API NestJS; API kết nối database; có bộ khung module blockchain và contract build/kiểm thử cơ bản. Cấu hình manifest/icons cho PWA. Chưa cần Redis/BullMQ hay hạ tầng production đầy đủ.

## Giai đoạn 2 - Hoàn thiện nghiệp vụ

Tích hợp S3-compatible storage; ví người dùng; luồng giao dịch Stellar; đồng bộ trạng thái; góp quỹ, hai lượt duyệt, giữ trước tiền, hoàn ứng, QR và quyết toán. Hoàn thiện và chạy bộ kiểm thử contract T01-T30, kiểm thử tích hợp FE-BE-wallet-testnet.

Đầu ra: chứng minh token thực sự vào quỹ, tới ví cửa hàng và hoàn lại; PostgreSQL phản ánh kết quả on-chain; hóa đơn lưu đúng kho; xử lý thất bại/mất kết nối/đơn trả trùng. Kiểm thử contract bắt đầu từ giai đoạn 1 và tiếp tục ở đây, không đợi tích hợp xong mới kiểm thử.

## Giai đoạn 3 - Tối ưu khi có nhu cầu

Bổ sung Redis, BullMQ, background workers riêng, GitHub Actions/CI/CD, monitoring và logging nâng cao. Không lấy việc chưa có queue làm lý do bỏ đối soát giao dịch hoặc quản lý TTL ở demo.

Đầu ra: công việc nền có retry và chống xử lý lặp; pipeline build/kiểm thử; theo dõi lỗi và vận hành rõ ràng. Mức độ triển khai tùy nhu cầu thực tế, không đưa tất cả vào yêu cầu bắt buộc giai đoạn đầu.

## Docker, Compose và triển khai

Docker đóng gói FE/BE và công việc nền khi cần. Docker Compose khởi chạy môi trường phát triển gồm FE/API/database; có thể thêm kho S3 local hoặc Redis khi tích hợp. Smart contract được build/deploy lên Stellar testnet; không chạy blockchain Stellar như một dịch vụ ứng dụng trong Compose.

## Cập nhật thay thế quyết định cũ

Phiên bản 1.2 thay backend nghiệp vụ Next.js Route Handlers bằng NestJS API riêng. Giữ một FE responsive/PWA; bổ sung Tailwind CSS, TanStack Query, Prisma, S3 và Docker; Redis/BullMQ tùy nhu cầu. Các quy tắc quỹ, duyệt, QR, quyết toán và phân chia on-chain/off-chain ở trang 2-16 vẫn có hiệu lực.

# Tài liệu và thiết kế tham chiếu

Các liên kết dưới đây tập hợp tài sản thiết kế và nguồn học đã được sử dụng trong quá trình trao đổi. Mốc tổng hợp: 27/11/2026. Tên hàm, phiên bản SDK và câu lệnh triển khai phải được kiểm tra với môi trường thực tế khi bắt đầu viết code.

## Thiết kế của dự án

Nguồn thiết kế duy nhất cho coding: file TourPay Mobile dưới đây. Bản Figma web cũ không dùng để triển khai, trộn component hoặc lập danh sách màn hình. Desktop được triển khai responsive từ chính thiết kế Mobile này.

[Figma TourPay Mobile - nguồn duy nhất cho desktop/mobile/PWA](https://www.figma.com/design/taFuWMPNXpu50xQrlI26dg?node-id=2-478)

[Prototype app có sáu điểm bắt đầu](https://www.figma.com/proto/taFuWMPNXpu50xQrlI26dg?node-id=2-478&scaling=scale-down)

## Nguồn kỹ thuật chính thức

[S1  Stellar hướng dẫn tạo build và kiểm thử contract Rust](https://developers.stellar.org/docs/build/smart-contracts/getting-started/hello-world)

[S2  Stellar Asset Contract và tương tác với tài sản](https://developers.stellar.org/docs/tokens/stellar-asset-contract)

[S3  Soroban Authorization](https://developers.stellar.org/docs/learn/fundamentals/contract-development/authorization)

## Nguồn học và tham khảo sản phẩm

[Chương trình học Stellar và VKU](https://stellar-vku.vercel.app/vi)

[Ý tưởng và prompt tạo contract](https://stellar-vku.vercel.app/en/learn/contract/prompt)

[Build deploy và nộp bài](https://stellar-vku.vercel.app/en/learn/contract/ship)

[Basal Pay tham khảo màu và trải nghiệm QR](https://basalpay.com/vi)

Bài nhập môn VKU hướng tới một contract nhỏ, có thể bắt đầu bằng ghi số liệu. TourPay đã chọn phạm vi cao hơn: chuyển tài sản thử nghiệm và có kiểm soát quỹ. Vì vậy không thể chỉ sao chép bài mẫu rồi coi toàn bộ chức năng TourPay đã hoàn tất.

## Triển khai quyết toán Mốc 7 (01/12/2026)

ABI 6 dùng quỹ mới, không nâng cấp/di chuyển tiền quỹ cũ. Trưởng nhóm lập một phương án bất biến; mọi thành viên kể cả trưởng nhóm ký. Không sửa/hủy/mở lại hoặc bỏ qua người vắng. Thu mọi khoản thiếu trước hoàn; người thiếu tự ký nộp, ghi riêng khỏi đóng góp. Mỗi người tự nhận toàn bộ số ròng dương về ví đã khóa, theo dõi riêng để không trả lặp. Thành viên bất kỳ đóng sau khi mọi nghĩa vụ hoàn tất và số dư/giữ/ứng bằng 0. Hoàn ứng đã nhận hiện riêng, không cộng lại vào số ròng. [Nghiệm thu Mốc 7](milestones/07-settlements.md).

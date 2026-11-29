# Kiểm chứng ví iPhone — phần còn mở của TP04

Thiết bị mục tiêu: iPhone của chủ dự án, Varial Mobile; Safari là trình duyệt mục tiêu. Chủ dự án xác nhận ngày 29/11/2026: **Varial v1.31.30, iOS 26.2**. PWA cài lên màn hình chính vẫn thuộc TP19.

Ví demo riêng: `GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D`, ban đầu được cấp 10.000 XLM Testnet. Ngày 28/11/2026 đã ký trustline bằng iPhone và được operator cấp 1.000 DEMOUSD, sau đó chuyển SAC qua Chrome + ví iPhone và Safari trên chính iPhone. Số dư DEMOUSD tại lần xác minh mới nhất là `996.0000000`. Bằng chứng nằm trong [biên bản Mốc 2](../milestones/02-wallet-testnet.md). PWA cài đặt chưa thử. Không nhập seed/private key vào TourPay.

## Phần đã triển khai

- `WalletConnectPort` dùng interface `WalletPort`, đi qua `StellarWalletAdapter` và pipeline intent/submit/reconcile hiện có.
- `@walletconnect/sign-client 2.26.1`, chỉ đề xuất chain `stellar:testnet`. Chọn một địa chỉ; xác minh source/body/chữ ký XDR đúng Testnet trước khi gửi BE. Không dùng sign-and-submit từ ví.
- QR/copy URI, hủy đúng pairing topic, chặn kết quả kết nối trễ, hết hạn phiên tự xóa context. Mỗi lần bấm kết nối cần duyệt mới, không tự tin cậy session SDK lưu từ lần trước.
- Mobile không lưu signed XDR vào localStorage và không tái dùng chữ ký ở retry chưa được BE nhận. Intent/token vẫn được giữ để đối soát, không tạo khoản chuyển mới khi mất phản hồi.
- Project ID do chủ dự án cung cấp nằm trong `.env` ignored. Env mẫu để trống; đây là public identifier, không phải private key. SDK chỉ khởi tạo khi người dùng chọn WalletConnect, không khởi tạo relay khi SSR/build.
- Session chain là quyền Testnet đã đàm phán, không phải API đọc active network trong điện thoại. Ví kiểm tra active network khi ký; TourPay kiểm chứng chữ ký cho đúng Testnet và account.

## Lỗi domain đã xác định

Ảnh iPhone báo **Untrusted Transaction Domain** khi ký từ `http://localhost:3000`. Pairing đã thực hiện, nhưng request ký bị ví chặn trước khi cho ký. Vì vậy intent chỉ ở `PREPARED`, chưa phải giao dịch blockchain thành công/thất bại.

Đã đọc [WalletKitProvider của Varial](https://github.com/stellar/freighter-mobile/blob/main/src/providers/WalletKitProvider.tsx): ví lấy origin của request từ Verify, so hostname với metadata của session đang được kết nối. Hàm [getHostname](https://github.com/stellar/freighter-mobile/blob/main/src/helpers/protocols.ts) trả null cho HTTP. Chỉ đổi loại SDK hoặc quét lại QR trên HTTP không xử lý được nguyên nhân này.

TourPay hiện chặn tạo phiên mobile từ HTTP và hướng dẫn mở đúng URL HTTPS. Metadata luôn lấy origin của trang thật, không giả mạo domain khác. Trên HTTPS, FE gọi API qua `/api/backend/*`; Next.js chuyển tới `TOURPAY_API_INTERNAL_URL` server-side (mặc định `http://127.0.0.1:3001`). iPhone không phải gọi `localhost:3001` trên chính điện thoại. API desktop HTTP cấu hình riêng vẫn được giữ.

## Chuẩn bị URL thử nghiệm

Phương án đang chuẩn bị: bản Next.js production local ở cổng 3100, NestJS local 3001 và PostgreSQL 55432. Dùng một URL HTTPS tạm thời qua Cloudflare Quick Tunnel, chỉ trỏ tới FE production. Không public trực tiếp PostgreSQL hoặc cổng API. Proxy FE chỉ chuyển đến backend origin được cấu hình sẵn, không nhận URL đích từ request.

Chủ dự án đã đồng ý mở tunnel tạm và cung cấp email được phép truy cập. Lần mở trước đã kiểm tra: trang app và API đều chuyển tới đăng nhập Cloudflare khi chưa xác thực. URL hết tác dụng khi dừng tunnel; mỗi lần mở lại nhận URL mới. Không gửi mật khẩu/email OTP cho agent. Đây là bản thử, chưa phải bản production chính thức và chưa triển khai Mốc 3.

Tài liệu [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) xác nhận URL tạm và khả năng giới hạn email. Binary đã được tải từ release chính thức vào `.local/tools` ignored và đối chiếu SHA256 với digest release; việc tải/kiểm tra version không mở tunnel.

## Chạy lại trên máy đã chuẩn bị

Dùng PowerShell và mở Docker Desktop. Dừng frontend và tunnel trước khi build lại; không build đè trong lúc `next start` còn phục vụ bản cũ. Giữ dữ liệu database và file `.env`. Các lệnh dưới chạy tại `D:\LearnCode\videcode\TourPay`.

**Terminal 1 — chuẩn bị:**

```powershell
cd "D:\LearnCode\videcode\TourPay"
docker compose up -d --wait postgres
npm run db:migrate
$env:NEXT_PUBLIC_API_URL = "/api/backend"
npm run build
```

Chỉ tiếp tục nếu các lệnh thành công. Biến API ở trên chỉ áp dụng cho terminal này và bản build, giúp trang preview HTTP lẫn HTTPS đều đi qua proxy cùng origin. Máy này đã cài dependencies; chỉ cần `npm ci` trước bước build nếu thiếu dependencies hoặc vừa cập nhật lockfile.

**Sau khi build thành công, chạy API tại Terminal 1:**

```powershell
npm run dev:be
```

Kiểm tra `http://localhost:3001/health/ready`: phải có `status: ready`, `database: connected`.

**Terminal 2 — frontend bản build ở cổng 3100:**

```powershell
cd "D:\LearnCode\videcode\TourPay"
node node_modules/next/dist/bin/next start fe --hostname 127.0.0.1 --port 3100
```

Kiểm tra `http://127.0.0.1:3100/dev/health`: phải hiển thị `API: ready · Database: connected`. Cổng 3100 này là đích của tunnel. Bước ký iPhone vẫn phải mở bằng URL HTTPS mới, không dùng trực tiếp HTTP.

**Terminal 3 — HTTPS tạm:** thay `YOUR_EMAIL` bằng email đã được chủ dự án cho phép.

```powershell
cd "D:\LearnCode\videcode\TourPay"
& ".\.local\tools\cloudflared.exe" --no-autoupdate tunnel --url http://127.0.0.1:3100 --allowed-mail "YOUR_EMAIL" --protocol http2
```

Giữ cả ba terminal chạy. Dùng URL `https://...trycloudflare.com` mới in tại Terminal 3; link cũ có thể đã hết hiệu lực. Mở trực tiếp bằng Chrome trên máy tính, tự đăng nhập email/OTP và tải lại bằng Ctrl+Shift+R nếu cần. Khi xác nhận trong Varial, domain phải trùng domain HTTPS mới.

**Kiểm thử tự động — dùng terminal khác, chạy tuần tự:**

```powershell
cd "D:\LearnCode\videcode\TourPay"
npm test
npm run test:e2e --workspace=@tourpay/be
```

Lần kiểm chứng trước đạt 107 unit tests và 16 database tests; các số này không thay bằng chứng ký iPhone. Chạy test lúc chưa mở giao dịch trong ví, vì build shared packages có thể làm API dev khởi động lại. Không chạy nhiều tiến trình Vitest đồng thời.

Khi kết thúc, Ctrl+C ở tunnel, frontend và API; muốn dừng database dùng `docker compose stop postgres`. Không cần xóa volume hoặc tạo môi trường token mới để chạy lại.

## Lỗi chunk còn đang kiểm tra

Chủ dự án báo `Failed to load chunk /_next/static/chunks/1d4v8jwfrw36o.js from module 26498`, xác nhận Chrome Network hiện **CORS error**. File local có thật, trả HTTP 200 với `application/javascript`. Thử qua HTTPS local tải đủ SDK và tạo QR thành công; request ẩn danh tới chính chunk trên tunnel trả HTTP 302 sang `login.trycloudflare.com`. Các bằng chứng này khoanh vùng đường xác thực/tải tài nguyên qua Cloudflare, chưa chứng minh cookie thực tế trong request của Chrome người dùng.

Đã thêm `crossOrigin: 'use-credentials'` vào `fe/next.config.ts` theo [hướng dẫn CORS của Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/cors/), build lại và khởi động lại riêng frontend. Không bỏ giới hạn email hoặc thêm CORS wildcard. Browser QA HTTPS kiểm tra script tĩnh/lazy đều có `crossOrigin=use-credentials`, gửi cookie thử nghiệm, tải HTTP 200 và tạo QR; 43 kiểm thử FE đạt. Lần thử tiếp theo, người dùng đã kết nối được ví iPhone trên tunnel, nhưng màn hình còn lỗi đọc API; chưa có bằng chứng ký giao dịch thành công.

Kiểm tra sau khi pairing: API trực tiếp và proxy `/api/backend` đều trả HTTP 200; ví iPhone có 10.000 XLM, chưa có trustline DEMOUSD. API client và trang kiểm tra hệ thống hiện khai báo rõ `credentials: 'include'`. Với request cùng origin, mặc định của fetch vốn đã gửi cookie nên thay đổi này **chưa chứng minh nguyên nhân hoặc đã sửa được lỗi trên tunnel**. Browser QA HTTPS local xác nhận request health/số dư gửi cookie thử nghiệm và nhận HTTP 200. Đang chờ kiểm tra lại trên phiên Cloudflare của người dùng cùng Request URL/redirect nếu lỗi còn xuất hiện; không ghi nhận pairing là giao dịch tài chính thành công.

### Đã xác định redirect đăng nhập, chưa thông qua thử nghiệm tunnel

Console người dùng cung cấp sau đó xác nhận cả `/api/backend/v1/demo/config` và đường đọc số dư bị redirect sang trang Cloudflare Access khác origin rồi bị CORS chặn. Khi mở trực tiếp `/api/backend/health/ready` trong cùng Chrome và đăng nhập, người dùng vẫn bị lặp đăng nhập. Các endpoint local tiếp tục trả HTTP 200. Vì vậy cần xử lý phiên xác thực của tunnel trước khi thử giao dịch; thêm header CORS ở NestJS không xử lý được trang đăng nhập do Cloudflare trả về.

[Issue Cloudflare #1752](https://github.com/cloudflare/cloudflared/issues/1752) đang mở, có báo cáo tương tự với Quick Tunnel `--allowed-mail`, gồm Windows/Chrome và iPhone. Đây là bằng chứng về lỗi đã được cộng đồng báo cáo, không phải xác nhận nguyên nhân `identity_exp` hoặc thời gian hết hạn chính xác trên máy TourPay. Chưa tìm thấy bản sửa đã được maintainer xác nhận trong issue tại lần kiểm tra ngày 28/11/2026.

Không tiếp tục yêu cầu nhập OTP lặp lại hoặc ký giao dịch khi API chưa đọc được. Bản FE production và API local đã sẵn sàng; chưa mở tunnel thay thế. Chủ dự án mới cho phép tunnel giới hạn email, vì vậy cần quyết định rõ trước khi đổi sang URL công khai. Có thể giữ yêu cầu email bằng phương án named tunnel + Access, nhưng cần tài khoản/tên miền và cấu hình riêng; không coi đó là đã có sẵn. Không chép các URL đăng nhập chứa `meta`, `state`, cookie hoặc OTP vào tài liệu.

### Link công khai cho buổi thử đã được cho phép

Ngày 28/11/2026, chủ dự án đồng ý dùng HTTPS tạm không yêu cầu email cho buổi test. Đã dừng đúng tunnel giới hạn email cũ và mở tunnel mới trỏ tới FE production 3100, giữ nguyên API, database và cấu hình ví. Lệnh cho phương án này:

```powershell
& ".\.local\tools\cloudflared.exe" --no-autoupdate tunnel --url http://127.0.0.1:3100 --protocol http2
```

Ai có URL đều truy cập được bản demo; dừng tiến trình tunnel khi kết thúc buổi thử. Không mặc định thay thế yêu cầu kiểm soát truy cập khi triển khai chính thức. URL tạm được gửi trong chat, không dùng làm cấu hình cố định của dự án.

Kiểm tra bằng trình duyệt thật qua HTTPS công khai: trang hiển thị, QR WalletConnect tạo thành công rồi được hủy; trang health báo API ready/database connected. Config và số dư đều HTTP 200, không redirect, không có page error; `/.env` và `/.git/config` trả 404. Ví iPhone vẫn 10.000 XLM, chưa trustline, 0 DEMOUSD tại lần kiểm tra này. Đã yêu cầu người dùng kết nối mới và ký trustline; **chưa coi kiểm tra tự động là bằng chứng ký iPhone thành công**.

Dừng frontend trước khi build theo thứ tự trên để tránh manifest cũ trỏ vào file mới. Sau cập nhật, tải lại trang HTTPS bằng Ctrl+Shift+R. Nếu vẫn lỗi, ghi rõ Request URL/redirect hostname và lỗi Console; không gửi cookie, token, OTP hoặc HAR chứa thông tin xác thực.

## Các bước thử sau khi có HTTPS

1. Mở đúng URL HTTPS trên máy tính hoặc Safari iPhone; nếu giới hạn email, chủ dự án tự đăng nhập bằng mã OTP nhận qua email. Không dùng localhost HTTP cho bước ký mobile.
2. Chọn “Kết nối ví iPhone / WalletConnect”, xác nhận đúng domain HTTPS và tài khoản Testnet trong Varial. Trên máy tính có thể quét QR bằng iPhone. Trên cùng iPhone, chủ dự án đã thử thành công cách chụp màn hình QR do Safari tạo rồi dùng Varial quét từ ảnh, sau đó trở về đúng tab Safari ban đầu. Ảnh phiên bản Varial thực tế không có ô dán URI; hướng dẫn dán URI trước đây đã được sửa. Không gửi ảnh QR kết nối cho người khác; mã hết hạn thì tạo lại từ Safari.
3. Xác nhận trustline DEMOUSD trong ví. Nếu intent cũ đã hết hạn, tra trạng thái để đóng đúng intent trước khi mở yêu cầu mới. Không tự coi việc pairing thành công là ký thành công.
4. Khi Horizon xác nhận trustline, operator chạy `npm run demo:seed -- GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D`.
5. Thử chuyển 1 DEMOUSD bằng chữ ký iPhone, kiểm chứng hash/SAC/recipient/amount và số dư nguồn/đích trên mạng. Ghi rõ nếu trình duyệt là desktop còn ví ký là iPhone; không đồng nhất bằng chứng đó với Safari.
6. Thử lại trong Safari bằng cùng URL HTTPS, chuyển qua ứng dụng ví rồi trở lại, giữ đúng intent/hash. PWA đã cài đặt còn phải thử riêng tại TP19.

Các mục chưa có bằng chứng vẫn giữ mở trong kế hoạch/biên bản Mốc 2. Ghi hash, trạng thái và điều kiện thử sau mỗi bước, không đánh dấu đạt bằng mock.

### Phân biệt đóng hộp ký và từ chối ký (Mốc 4)

Varial v1.31.30 / iOS 26.2: người dùng đã xác nhận chạm bên ngoài hộp ký có thể làm ẩn giao diện trong khi yêu cầu vẫn chờ. Đóng hẳn và mở lại Varial làm hộp cũ xuất hiện. TourPay không điều khiển được hộp native; phải chọn đúng tài khoản và Cancel/Từ chối các hộp cũ. Nếu protocol không còn phản hồi, ngắt phiên WalletConnect đã chọn và quét QR mới. Không xóa dữ liệu giao dịch để bỏ qua trạng thái chưa rõ.

Lượt ký envelope hết hạn sau 3 phút, khác hạn yêu cầu chi 24 giờ. Bản thử giữ 30 giây dự phòng trước gửi, chỉ mở ký khi còn hơn 45 giây; phản hồi đến quá muộn không được tự gửi. Chờ đối soát xác nhận intent hết hạn rồi ký lại trên **cùng yêu cầu chi**, không tạo khoản chi khác. Kiểm tra và bài test hiện tại ở [biên bản Mốc 4](../milestones/04-requests-payments.md).

Việc đóng/mở lại Varial ở nhánh khôi phục **không phải bước ký thông thường**. Bình thường ví nhận yêu cầu, người dùng xác nhận và TourPay đọc kết quả. Ngày 29/11, chủ dự án đã xác nhận mở lại Varial và Cancel hộp cũ khôi phục được; vẫn ghi nhận giới hạn trải nghiệm native, không tuyên bố web đã sửa được hộp thoại của ví.

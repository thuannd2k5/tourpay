# Sửa lỗi tạo quỹ bị chặn do phí tài nguyên tăng trong lúc chờ ký — 11/12/2026

## Chẩn đoán

Lượt CREATE_FUND bị chặn trước khi gửi: bản chuẩn bị khai báo resourceFee753595259 stroops, nhưng mô phỏng sau đó cần753623824. Footprint, số byte đọc/ghi và ngân sách instructions vẫn đủ. Signed XDR chưa được nhận vào DB, broadcastAt còn null. Đây là thiếu dự phòng phí trước khi ký, không phải yêu cầu tạo lại chuyến đi hoặc nạp USDC lại.

[Quy tắc phí Soroban](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0046-07.md) tách phí đưa giao dịch vào ledger và phí tài nguyên; phần dự phòng ở đây được đặt trong resourceFee trước khi ví ký.

## Thay đổi

`withResourceFeeHeadroom` được gọi sau mô phỏng enforce và lắp dữ liệu cuối, trước khi trả envelope cho ví. Dự phòng1% resourceFee, tối thiểu100000 stroops (0,01 XLM), tối đa10000000 stroops (1 XLM) tăng thêm. Tổng phí vẫn phải nằm trong uint32; mức quá cao bị từ chối thay vì tràn số.

Giữ nguyên sequence, action/auth, thời hạn, footprint và instruction limits; giữ inclusion fee. Từ chối rebuild một Soroban envelope đã ký. Classic trustline/ramp payments giữ nguyên. Signed preflight vẫn kiểm đủ phí/tài nguyên/footprint; không nới kiểm tra hoặc sửa chữ ký để gửi bản cũ.

Tradeoff: mức phí tối đa và yêu cầu số dư XLM trong ví tăng theo phần dự phòng, được cố định trước khi người dùng ký. Dự phòng có giới hạn; thay đổi lớn hơn vẫn bị chặn an toàn.

## Bằng chứng

- Tái hiện đúng lỗi bằng test CREATE_FUND: RPC min fee tăng nhưng nội dung giữ nguyên → RED409, sau sửa GREEN.
- Helper floor/cap/overflow/signed rejection/classic preservation: RED missing module → GREEN; gateway+helper20/20.
- Toàn bộ BE156/156, PG transactions+funds31/31, typecheck và lint qua; Docker BE build/recreate healthy.
- Chuẩn bị và preflight chỉ đọc trên RPC Testnet thật, ledger6188703→6188704; bản Gateway đã triển khai cũng qua ledger6188716→6188717. Body không thay đổi,0 chữ ký,0 broadcast, không tạo intent hay sửa dữ liệu nguồn trong bài thử.
- Một focused review riêng cho bug mới (không review lại Gate C): không có Critical/Important. Minor để sau: fixture helper hiện dùng auth/footprint rỗng, nên assertion chưa bao phủ trực tiếp việc giữ nguyên các entry có nội dung; SDK cloneFrom đã được kiểm tra và bài RPC thực tế qua.

Chủ dự án đã kiểm thử lại toàn vòng thành công ngày 11/12/2026, bao gồm bước tạo quỹ. Bản sửa được nghiệm thu cùng Gate C; không cần tạo lại chuyến đi hoặc nạp lại tiền để xử lý lượt ký cũ.

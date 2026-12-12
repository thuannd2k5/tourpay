import {signatureWaitMessage} from './signature-wait';
export function walletMessage(error:unknown) {
  const wait=signatureWaitMessage(error);if(wait)return wait;
  const value=error instanceof Error?error.message:'Không thực hiện được thao tác';
  if(/requires HTTPS/.test(value)) return 'Ví iPhone cần mở TourPay bằng địa chỉ HTTPS thử nghiệm. Kết nối từ localhost HTTP chưa hỗ trợ ký trên Varial Mobile.';
  if(/Failed to fetch|NetworkError|fetch failed/i.test(value)) return 'Tạm mất kết nối API. Bấm Làm mới để đọc lại số dư; không cần ký lại giao dịch đã thành công.';
  if(/select Testnet|switch.*Testnet/i.test(value)) return 'Hãy chuyển ví sang Testnet rồi kết nối lại.';
  if(/Install or unlock/.test(value)) return 'Hãy cài hoặc mở khóa Varial / Freighter trên trình duyệt này.';
  if(/rejected|denied|declined/i.test(value)) return 'Bạn đã từ chối thao tác trong ví. Có thể thử lại khi sẵn sàng.';
  if(/changed|cancelled/i.test(value)) return 'Ví hoặc mạng đã thay đổi. Hãy kết nối lại.';
  if(/unfinished/i.test(value)) return 'Có giao dịch chưa hoàn tất. Hãy kiểm tra trạng thái trước khi tạo giao dịch mới.';
  return value;
}

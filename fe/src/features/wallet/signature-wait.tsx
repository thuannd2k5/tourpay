'use client';
import Link from 'next/link';
export function signatureWaitMessage(error:unknown):string|null {
  const text=error instanceof Error?error.message:'';
  if(/signature wait stopped/i.test(text))return 'Đã dừng chờ phản hồi ký. Kiểm tra trạng thái rồi tiếp tục đúng giao dịch; nếu ví không hiện yêu cầu, kết nối lại ví. Chữ ký trả về muộn sẽ không được tự gửi.';
  if(/signature timed out/i.test(text))return 'Ví chưa phản hồi trong thời gian chờ. Kiểm tra trạng thái, mở đúng tài khoản trong Varial hoặc kết nối lại ví trước khi tiếp tục.';
  if(/prepared transaction expired/i.test(text))return 'Lượt ký đã hết hạn. Kiểm tra trạng thái để xác nhận kết quả trước khi tạo lượt ký mới.';
  if(/transaction state changed/i.test(text))return 'Trạng thái giao dịch đã thay đổi. Hãy kiểm tra kết quả trước khi tiếp tục.';
  return null;
}
export function SignatureWaitControls({waiting,onStop}:{waiting:boolean;onStop:()=>void}) {
  if(!waiting)return null;
  return <div className="wallet-information-card wallet-notice trip-stack"><p>Đang chờ ví phản hồi ký. Nếu điện thoại chưa hiện yêu cầu, mở Varial và chọn đúng tài khoản đã kết nối. Tự dừng chờ sau tối đa 90 giây.</p><button className="tp-button secondary" type="button" onClick={onStop}>Dừng chờ ký</button><p className="support-text">Dừng chờ không hủy yêu cầu chi trên contract. Giao dịch được giữ để kiểm tra và tiếp tục; phản hồi ký đến muộn không được tự gửi. Nếu ví còn hiện yêu cầu ký cũ, hãy từ chối nó trước khi ký tiếp.</p><Link className="text-link" href="/" onClick={onStop}>Về Ví cá nhân để kết nối lại</Link></div>;
}

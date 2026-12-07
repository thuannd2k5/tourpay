'use client';
import Link from 'next/link';
import type {SigningRecovery} from '../../services/wallet-adapter';
import {WalletSignatureHandoff} from './mobile-signature-handoff';
export function signatureWaitMessage(error:unknown):string|null {
  const text=error instanceof Error?error.message:'';
  if(/prepared transaction too close to expiry/i.test(text))return 'Lượt ký cũ sắp hết hạn nên chưa gửi lên Stellar. Chờ trạng thái chuyển sang “Giao dịch hết hạn”, rồi bấm ký lại để nhận giao dịch mới. Không cần tạo lại yêu cầu chi.';
  if(/prepared transaction stale/i.test(text))return 'Bản giao dịch đã ký không còn đáp ứng yêu cầu thực thi hiện tại. Chưa gửi lên Stellar. Bỏ lượt ký chưa gửi hoặc chờ hết hạn, rồi ký lại cùng yêu cầu chi nếu yêu cầu vẫn còn hiệu lực.';
  if(/unanswered mobile wallet request/i.test(text))return 'Varial còn giữ yêu cầu ký trước. Đóng hẳn rồi mở lại ví, bấm Cancel/Từ chối ở hộp ký cũ, sau đó kiểm tra lại trên TourPay.';
  if(/mobile wallet signing session requires reconnect/i.test(text))return 'Phiên ký chưa được xác nhận đã kết thúc. Hãy ngắt phiên cũ và kết nối WalletConnect mới trước khi ký tiếp.';
  if(/signature wait stopped/i.test(text))return 'Đã dừng chờ phản hồi ký. Chữ ký trả về muộn không được tự gửi. Hãy xử lý yêu cầu ký cũ theo hướng dẫn khôi phục trước khi ký tiếp.';
  if(/signature timed out/i.test(text))return 'Ví chưa phản hồi trong thời gian chờ. Kiểm tra trạng thái, mở đúng tài khoản trong Varial hoặc kết nối lại ví trước khi tiếp tục.';
  if(/prepared transaction expired/i.test(text))return 'Lượt ký đã hết hạn. Kiểm tra trạng thái để xác nhận kết quả trước khi tạo lượt ký mới.';
  if(/transaction state changed/i.test(text))return 'Trạng thái giao dịch đã thay đổi. Hãy kiểm tra kết quả trước khi tiếp tục.';
  return null;
}
export function TransactionFailureDetail({code}:{code?:string|null}){
  const messages:Record<string,string>={
    RESOURCE_LIMIT_EXCEEDED:'Stellar đã từ chối vì giao dịch vượt tài nguyên đã khai báo. Thao tác không được áp dụng; có thể bấm ký lại để chuẩn bị giao dịch mới.',
    RPC_RESOURCE_LIMIT_EXCEEDED:'RPC báo tài nguyên của bản giao dịch không còn đủ. Đang đối soát giao dịch cũ trước khi cho phép ký lại.',
    RPC_TX_TOO_LATE:'RPC báo giao dịch đến quá muộn. Đang đối soát; chỉ ký lại sau khi trạng thái cuối cùng được xác nhận.',
    RPC_TX_BAD_SEQ:'RPC báo số thứ tự giao dịch đã thay đổi. Đang kiểm tra xem giao dịch này đã được ghi nhận hay chưa.',
    RPC_TX_SOROBAN_INVALID:'RPC chưa chấp nhận dữ liệu Soroban của giao dịch. Đang đối soát trước khi cho phép chuẩn bị lại.',
    RPC_TX_INSUFFICIENT_FEE:'RPC chưa chấp nhận phí của giao dịch. Đang đối soát trước khi cho phép chuẩn bị lại.',
  };
  return code&&messages[code]?<p className="support-text">{messages[code]}</p>:null;
}
export function SignatureRecoveryNotice({recovery,checking,onCheck,onReconnect}:{recovery:SigningRecovery;checking?:boolean;onCheck:()=>void;onReconnect:()=>Promise<void>}) {
  if(!recovery)return null;
  return <section className="wallet-information-card wallet-notice trip-stack" aria-label="Khôi phục ký ví"><h3>Khôi phục xác nhận trong Varial</h3><p>{recovery==='pending'?'Ví chưa trả lời yêu cầu ký trước. TourPay tạm chặn ký tiếp để không xếp thêm yêu cầu vào hàng chờ.':'Phiên ký đã mất phản hồi hoặc hết thời gian chờ. Cần kết nối WalletConnect mới trước khi ký tiếp.'}</p><ol><li>Đóng hẳn Varial trong màn hình đa nhiệm, rồi mở lại đúng tài khoản.</li><li>Nếu hộp ký cũ xuất hiện, bấm <strong>Cancel / Từ chối</strong>.</li><li>Quay lại TourPay và kiểm tra lại trạng thái. Không cần tạo lại chuyến đi hoặc góp tiền.</li></ol><button className="tp-button secondary" disabled={checking} onClick={onCheck}>Kiểm tra lại sau khi từ chối</button><Link className="text-link" href="/" onClick={()=>void onReconnect()}>Ngắt phiên cũ và kết nối lại</Link><p className="support-text">Nếu vẫn chưa phục hồi, dùng liên kết trên để ngắt phiên cũ, rồi quét QR WalletConnect mới và đăng nhập lại. Việc này giữ nguyên yêu cầu chi và dữ liệu giao dịch.</p></section>;
}
export function SignatureWaitControls({waiting,onStop}:{waiting:boolean;onStop:()=>void}) {
  if(!waiting)return null;
  return <div className="wallet-information-card wallet-notice trip-stack"><WalletSignatureHandoff kind="transaction"/><p>Đang chờ ví phản hồi ký. Nếu điện thoại chưa hiện yêu cầu, mở Varial và chọn đúng tài khoản đã kết nối. Tự dừng chờ sau tối đa 90 giây.</p><button className="tp-button secondary" type="button" onClick={onStop}>Dừng chờ ký</button><p className="support-text">Dừng chờ không hủy yêu cầu chi trên contract. Giao dịch được giữ để kiểm tra và tiếp tục; phản hồi ký đến muộn không được tự gửi. Nếu ví còn hiện yêu cầu ký cũ, hãy từ chối nó trước khi ký tiếp.</p><Link className="text-link" href="/" onClick={onStop}>Về Ví cá nhân để kết nối lại</Link></div>;
}

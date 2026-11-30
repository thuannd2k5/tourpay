'use client';
import type {useTransaction} from '../../hooks/use-transaction';
export function AbandonPrepared({tx,onAbandoned}:{tx:ReturnType<typeof useTransaction>;onAbandoned?:()=>void}){
 if(!tx.canAbandon||tx.walletRecovery||tx.waitingForSignature)return null;
 return <div className="wallet-information-card wallet-notice trip-stack"><button className="tp-button secondary" disabled={tx.busy} onClick={()=>void tx.abandon().then(view=>{if(view.status==='CANCELLED')onAbandoned?.();}).catch(()=>{})}>Bỏ lượt ký chưa gửi</button><p className="support-text">Đóng lượt ký này để thao tác đơn khác. Đơn cửa hàng, yêu cầu chi và tiền đã giữ trên Stellar không thay đổi. Giao dịch đã gửi hoặc chưa rõ kết quả không thể bỏ bằng nút này.</p></div>;
}

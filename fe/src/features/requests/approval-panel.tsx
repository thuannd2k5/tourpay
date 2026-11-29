'use client';
import type {RequestView,RequestAction} from '@tourpay/shared-types';
import {useEffect,useState} from 'react';
import {displayFundAmount} from '../funds/fund-panel';
export const requestStates={PENDING:'Chờ duyệt',APPROVED:'Đủ duyệt · Đã giữ tiền',PAID:'Đã thanh toán',REJECTED:'Bị từ chối',CANCELLED:'Đã hủy',EXPIRED:'Đã hết hạn'};
export function RequestSummary({request}:{request:RequestView}){return <div className="trip-stack"><div className="section-heading"><h3>{request.input.memo||'Yêu cầu chi'}</h3><span className={`request-state state-${request.state.toLowerCase()}`}>{requestStates[request.state]}</span></div><strong className="request-amount">{displayFundAmount(request.input.amountAtomic)} DEMOUSD</strong><p className="support-text">Phiên bản {request.version} · Yêu cầu #{request.id}</p><details className="recipient-details" open><summary>Người nhận</summary><p className="public-address">{request.input.recipient}</p></details><p className="support-text">Người tạo: {request.creatorAddress.slice(0,6)}…{request.creatorAddress.slice(-4)}</p><h3>Phần chi mỗi người</h3><ul className="fund-contributions">{request.input.allocations.map(a=><li key={a.memberAddress}><span>{a.memberAddress.slice(0,6)}…{a.memberAddress.slice(-4)}</span><strong>{displayFundAmount(a.amountAtomic)} DEMOUSD</strong></li>)}</ul></div>;}
function RemainingTime({expiresAt,chainTimestamp}:{expiresAt:string;chainTimestamp:string}){
  const [elapsed,setElapsed]=useState({chain:chainTimestamp,seconds:0});
  useEffect(()=>{const started=performance.now(),timer=setInterval(()=>setElapsed({chain:chainTimestamp,seconds:Math.floor((performance.now()-started)/1000)}),1000);return()=>clearInterval(timer);},[chainTimestamp]);
  const remaining=Math.max(0,Number(BigInt(expiresAt)-BigInt(chainTimestamp))-(elapsed.chain===chainTimestamp?elapsed.seconds:0));
  return <p className="support-text">{remaining>0?`Còn khoảng ${Math.floor(remaining/3600)} giờ ${Math.floor(remaining%3600/60)} phút`:'Đã đến hạn dự kiến · Làm mới để xác nhận trên Stellar'} · Hạn {new Date(Number(expiresAt)*1000).toLocaleString('vi-VN')}</p>;
}
export function ApprovalPanel({request,actor,chainTimestamp,busy,onAction,onEdit,readOnly=false}:{request:RequestView;actor:string;chainTimestamp:string;busy:boolean;onAction:(action:RequestAction['action'],reason?:string)=>void;onEdit:()=>void;readOnly?:boolean}){
  const [reason,setReason]=useState(''),[error,setError]=useState<string|null>(null),creator=actor===request.creatorAddress,open=['PENDING','APPROVED'].includes(request.state),expired=BigInt(chainTimestamp)>=BigInt(request.expiresAt);
  function reject(){if(!reason.trim()){setError('Nhập lý do từ chối');return;}if(new TextEncoder().encode(reason).length>280){setError('Lý do quá dài. Hãy rút gọn');return;}setError(null);onAction('REJECT_REQUEST',reason.trim());}
  return <div className="wallet-information-card request-detail"><RequestSummary request={request}/>
    <h3>Phê duyệt · {request.approvalAddresses.length}/2</h3><p className="support-text">Cần hai ví khác người tạo. Mỗi ví chỉ duyệt một lần cho đúng phiên bản này.</p><ul className="fund-contributions">{request.approvalAddresses.map(a=><li key={a}>{a.slice(0,6)}…{a.slice(-4)} · Đã duyệt</li>)}</ul>
    {open&&<RemainingTime expiresAt={request.expiresAt} chainTimestamp={chainTimestamp}/>}
    {!readOnly&&(open&&expired?<button className="tp-button secondary" disabled={busy} onClick={()=>onAction('EXPIRE_REQUEST')}>Ký giải phóng yêu cầu hết hạn</button>:open&&<div className="trip-stack">
      {request.state==='PENDING'&&!creator&&<button className="tp-button primary" disabled={busy||request.approvalAddresses.includes(actor)} onClick={()=>onAction('APPROVE_REQUEST')}>Ký duyệt</button>}
      {request.state==='APPROVED'&&<><div className="wallet-information-card wallet-notice"><p>Tiền đã được giữ cho yêu cầu này. Thành viên bất kỳ có thể ký thực hiện đúng nội dung đã duyệt.</p></div><button className="tp-button primary" disabled={busy} onClick={()=>onAction('EXECUTE_REQUEST')}>Ký thanh toán {displayFundAmount(request.input.amountAtomic)} DEMOUSD</button></>}
      {creator?<><button className="tp-button secondary" disabled={busy} onClick={onEdit}>Sửa nội dung</button><button className="tp-button secondary" disabled={busy} onClick={()=>onAction('CANCEL_REQUEST')}>Ký hủy yêu cầu</button></>:<><label className="trip-field">Lý do từ chối<textarea value={reason} onChange={e=>setReason(e.target.value)} rows={2} maxLength={280}/></label><button className="tp-button secondary" disabled={busy} onClick={reject}>Ký từ chối</button></>}
    </div>)}
    {request.reason&&<p className="tp-error">Lý do: {request.reason}</p>}{error&&<p className="tp-error" role="alert">{error}</p>}
    {request.state==='PAID'&&<div className="wallet-information-card wallet-notice"><h3>Biên nhận thanh toán</h3><p>{request.paidAt?new Date(Number(request.paidAt)*1000).toLocaleString('vi-VN'):''}</p><p>Chi phí #{request.expenseId} · Đã ghi nhận một lần</p>{request.txHash?<a className="text-link" href={`https://stellar.expert/explorer/testnet/tx/${request.txHash}`} target="_blank" rel="noreferrer">Xem giao dịch thanh toán ↗</a>:<p>Đang đồng bộ mã giao dịch. Hãy làm mới sau vài giây.</p>}</div>}
  </div>;
}

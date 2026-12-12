'use client';
import Link from 'next/link';
import {AbandonPrepared} from '../wallet/abandon-prepared';
import {useEffect,useState,type FormEvent} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import type {ChainAction,FundContext,TripView} from '@tourpay/shared-types';
import {parseMoney} from '@tourpay/validators';
import {apiRequest} from '../../services/api-client';
import {useAuth} from '../auth/auth-provider';
import {useWallet} from '../wallet/wallet-provider';
import {useTransaction} from '../../hooks/use-transaction';
import {transactionRoute} from '../../services/transaction-route';
import {TransactionFailureDetail,SignatureWaitControls,SignatureRecoveryNotice,signatureWaitMessage} from '../wallet/signature-wait';
const errorText=(e:unknown)=>signatureWaitMessage(e)??(e instanceof Error?e.message:'Không thực hiện được thao tác. Hãy thử lại.');
export const displayFundAmount=(s:string)=>{const n=BigInt(s);return `${n/10000000n}.${((n%10000000n)/100000n).toString().padStart(2,'0')}`;};
const eventNames:Record<string,string>={fund_created:'Tạo quỹ',member_invited:'Mời thành viên',member_accepted:'Tham gia quỹ',fund_activated:'Kích hoạt quỹ',contribution:'Góp quỹ'};
export function FundPanel({trip}:{trip:TripView}){
  const auth=useAuth(),wallet=useWallet(),client=useQueryClient();
  const query=useQuery({queryKey:['fund',trip.id,auth.session?.userId],queryFn:()=>apiRequest<FundContext>(`/v1/trips/${trip.id}/fund`),enabled:!!auth.session,retry:false,refetchInterval:10000});
  const context=query.data,fund=context?.fund,assetCode=context?.assetCode??fund?.assetCode??'DEMOUSD';
  useEffect(()=>{
    if(!fund)return;
    const membersMatch=trip.members.length===fund.memberAddresses.length+fund.invitedAddresses.length&&fund.memberAddresses.every(a=>trip.members.some(m=>m.address===a&&m.accepted))&&fund.invitedAddresses.every(a=>trip.members.some(m=>m.address===a&&!m.accepted));
    if(trip.fundId!==fund.id||trip.state!==fund.state||!membersMatch){void client.invalidateQueries({queryKey:['trip',trip.id]});void client.invalidateQueries({queryKey:['trips']});}
  },[fund,trip,client]);
  return <section className="trip-stack" aria-label="Quỹ chuyến đi">
    <div className="wallet-information-card"><div className="section-heading"><h3>Quỹ chuyến đi</h3><button className="text-link" disabled={query.isFetching} onClick={()=>void query.refetch()}>Làm mới quỹ</button></div>
      {query.isPending?<p>Đang xác minh quỹ trên Stellar…</p>:query.error?<p role="alert" className="tp-error">{errorText(query.error)}</p>:fund?<><div className="balance-panel"><p>Số dư quỹ · {assetCode}</p><strong>{displayFundAmount(fund.balanceAtomic)}</strong><small>Đã xác nhận trên Stellar · ledger {fund.ledger}</small></div><p>{fund.state==='SETTLING'?'Đang quyết toán · Đã khóa chi/góp mới':fund.state==='CLOSED'?'Quỹ đã đóng':fund.state==='ACTIVE'?'Đang hoạt động · Danh sách thành viên đã khóa':'Chờ thành viên xác nhận · Chưa nhận tiền góp'}</p><ul className="fund-contributions">{fund.contributions.map(c=><li key={c.address}><span>{c.address.slice(0,6)}…{c.address.slice(-4)}</span><strong>{displayFundAmount(c.amountAtomic)} {assetCode}</strong></li>)}</ul></>:<p>Chưa tạo quỹ trên Stellar. Trưởng nhóm cần ký tạo quỹ trước khi mời thành viên.</p>}
    </div>
    {fund&&<div className="section-heading"><Link className="text-link" href={'/trips/'+trip.id+'/reports'}>Báo cáo chuyến đi</Link><Link className="text-link" href={'/trips/'+trip.id+'/history'}>Lịch sử giao dịch</Link></div>}
    {(context?.contractVersion??0)>=6&&fund&&fund.state!=='DRAFT'&&<Link className="tp-button primary" href={'/trips/'+trip.id+'/settlement'}>Quyết toán cuối chuyến</Link>}
    {context?.supportsSpending&&fund&&fund.state!=='DRAFT'&&<><div className="wallet-information-card"><p>Đã giữ: {displayFundAmount(fund.reservedAtomic)} {assetCode} · Khả dụng: {displayFundAmount(fund.availableAtomic??fund.balanceAtomic)} {assetCode}</p><p>{(context.contractVersion??0)>=4?'Chi phí đã xác nhận':'Đã chi'}: {displayFundAmount(fund.spentAtomic??'0')} {assetCode}</p>{(context.contractVersion??0)>=4&&<p>Ứng trước chưa hoàn: {displayFundAmount(fund.outstandingAtomic??'0')} {assetCode}</p>}</div><Link className="tp-button primary" href={`/trips/${trip.id}/requests`}>Yêu cầu chi và phê duyệt</Link>{fund.state==='ACTIVE'&&(context.contractVersion??0)>=5&&<Link className="tp-button secondary" href={'/pay/scan?tripId='+trip.id}>Quét QR cửa hàng</Link>}{(context.contractVersion??0)>=4&&<Link className="tp-button secondary" href={'/trips/'+trip.id+'/expenses'}>Hóa đơn và hoàn ứng</Link>}</>}
    {context&&!query.error&&(context.currentContractId&&context.currentContractId!==context.contractId?<div className="wallet-information-card wallet-notice"><h3>Quỹ demo cũ được giữ để đối chiếu</h3><p>Tạo chuyến đi mới để thử yêu cầu chi và thanh toán. Lịch sử và số dư quỹ cũ được giữ nguyên.</p><Link className="text-link" href="/trips/new">Tạo chuyến đi mới</Link></div>:wallet.session&&auth.session?.address===wallet.session.address?<FundActions key={`${trip.id}:${wallet.session.address}`} trip={trip} context={context}/>:<div className="wallet-information-card wallet-notice"><p>Để ký thao tác quỹ, kết nối lại đúng ví đã đăng nhập.</p><Link className="text-link" href="/">Kết nối ví</Link></div>)}
    {!!context?.history.length&&<details className="wallet-information-card stellar-activity"><summary><span>Hoạt động trên Stellar</span><span className="activity-show">Hiển thị</span><span className="activity-hide">Ẩn bớt</span></summary><ul className="fund-history">{context.history.map((e,i)=><li key={`${e.txHash}:${i}`}><span>{eventNames[e.kind]??e.kind}{e.amountAtomic?` · ${displayFundAmount(e.amountAtomic)} ${assetCode}`:''}</span><a className="text-link" target="_blank" rel="noreferrer" href={`https://stellar.expert/explorer/testnet/tx/${e.txHash}`}>Xem giao dịch ↗</a></li>)}</ul><p>Lịch sử có thể cập nhật chậm hơn số dư vài giây.</p></details>}
    {context&&<details className="recipient-details"><summary>Thông tin quỹ Testnet</summary><p className="public-address">Contract: {context.contractId}<br/>Mã quỹ: {trip.proposedFundId}</p></details>}
  </section>;
}
function FundActions({trip,context}:{trip:TripView;context:FundContext}){
  const {adapter,session}=useWallet(),auth=useAuth(),client=useQueryClient(),address=session!.address;
  const tx=useTransaction(address,adapter,auth.session?.address===address),fund=context.fund,assetCode=context.assetCode??fund?.assetCode??'DEMOUSD',owner=address===trip.ownerAddress;
  const [member,setMember]=useState(''),[amount,setAmount]=useState(trip.suggestedContributionAtomic?displayFundAmount(trip.suggestedContributionAtomic):'100.00'),[error,setError]=useState<string|null>(null);
  const input={tripId:trip.id,fundId:trip.proposedFundId,contractId:context.contractId};
  const blocked=tx.offline||tx.busy||!!tx.walletRecovery||!!tx.pendingAction||!!(tx.view&&['SUBMITTED','PENDING','UNKNOWN'].includes(tx.view.status));
  useEffect(()=>{if(tx.view?.status==='SUCCESS'){void client.invalidateQueries({queryKey:['fund',trip.id]});void client.invalidateQueries({queryKey:['trip',trip.id]});void client.invalidateQueries({queryKey:['trips']});}},[tx.view?.intentId,tx.view?.status,client,trip.id]);
  async function send(action:ChainAction){setError(null);try{await tx.execute(action);}catch(e){setError(errorText(e));}}
  function invite(e:FormEvent){e.preventDefault();void send({action:'INVITE_MEMBER',input:{...input,member:member.trim()}});}
  function contribute(e:FormEvent){e.preventDefault();try{const amountAtomic=parseMoney(amount);if(BigInt(amountAtomic)<=0n)throw new Error('Nhập số tiền lớn hơn 0');void send({action:'CONTRIBUTE',input:{...input,amountAtomic}});}catch(e){setError(errorText(e));}}
  return <div className="trip-stack fund-actions">
    <SignatureRecoveryNotice recovery={tx.waitingForSignature?null:tx.walletRecovery} checking={tx.checking} onCheck={()=>void tx.refresh()} onReconnect={()=>adapter.disconnect()}/>
    {!fund&&owner&&<button className="tp-button primary" disabled={blocked} onClick={()=>void send({action:'CREATE_FUND',input})}>Ký tạo quỹ trên Stellar</button>}
    {fund?.state==='DRAFT'&&<>
      <div className="wallet-information-card wallet-notice"><h3>{fund.memberAddresses.length} đã xác nhận · {fund.invitedAddresses.length} lời mời chờ</h3><p>Cần 3–10 thành viên xác nhận. Tất cả lời mời phải được chấp nhận trước khi khóa danh sách.</p>{fund.invitedAddresses.map(a=><p className="public-address" key={a}>{a}</p>)}</div>
      {fund.invitedAddresses.includes(address)&&<button className="tp-button primary" disabled={blocked} onClick={()=>void send({action:'ACCEPT_INVITE',input})}>Ký xác nhận tham gia</button>}
      {owner&&<><form className="trip-stack" onSubmit={invite}><label className="trip-field">Mời bằng địa chỉ ví<input value={member} onChange={e=>setMember(e.target.value)} required pattern="G[A-Z2-7]{55}" maxLength={56} placeholder="G…" autoCapitalize="characters" spellCheck={false}/><small>Thành viên đăng nhập TourPay bằng ví này để xem và ký tham gia.</small></label><button className="tp-button secondary" disabled={blocked||fund.memberAddresses.length+fund.invitedAddresses.length>=10} type="submit">Ký gửi lời mời</button></form><button className="tp-button primary" disabled={blocked||fund.memberAddresses.length<3||fund.invitedAddresses.length>0} onClick={()=>void send({action:'ACTIVATE_FUND',input})}>Kích hoạt và khóa danh sách</button></>}
    </>}
    {fund?.state==='ACTIVE'&&fund.memberAddresses.includes(address)&&<form className="trip-stack" onSubmit={contribute}><label className="trip-field">Số tiền góp · {assetCode}<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} required/><small>Mỗi thành viên có thể góp khác nhau. Phí mạng trả bằng XLM riêng.</small></label><button className="tp-button primary" type="submit" disabled={blocked}>Ký góp quỹ</button></form>}
    {(error||tx.error)&&<p role="alert" className="tp-error">{error??errorText(tx.error)}</p>}
    {tx.busy&&<p role="status">Đang xử lý. Xác nhận trong ví nếu có yêu cầu ký…</p>}
    <SignatureWaitControls waiting={tx.waitingForSignature} onStop={tx.cancelSignatureWait}/>
    <AbandonPrepared tx={tx} onAbandoned={()=>setError(null)}/>
    {tx.pendingAction&&!tx.walletRecovery&&(tx.view?.status==='PREPARED'||!tx.view)&&('tripId' in tx.pendingAction.input&&tx.pendingAction.input.tripId===trip.id&&['CREATE_FUND','INVITE_MEMBER','ACCEPT_INVITE','ACTIVATE_FUND','CONTRIBUTE'].includes(tx.pendingAction.action)?<button className="tp-button secondary" disabled={tx.busy} onClick={()=>void send(tx.pendingAction!)}>Tiếp tục giao dịch đang mở</button>:<Link className="text-link" href={transactionRoute(tx.pendingAction)}>Mở giao dịch đang chờ ở màn hình trước</Link>)}
    {tx.view&&<div className="wallet-information-card"><h3>{tx.view.status==='SUCCESS'?'Giao dịch thành công':tx.view.status==='CANCELLED'?'Đã bỏ lượt ký · Chưa gửi lên Stellar':tx.view.status==='FAILED'?'Giao dịch thất bại':tx.view.status==='EXPIRED'?'Giao dịch hết hạn':'Giao dịch đang chờ xác nhận'}</h3><TransactionFailureDetail code={tx.view.errorCode}/>{tx.view.txHash&&!tx.busy&&!['PREPARED','EXPIRED','CANCELLED'].includes(tx.view.status)&&<a className="text-link" href={`https://stellar.expert/explorer/testnet/tx/${tx.view.txHash}`} target="_blank" rel="noreferrer">Xem giao dịch trên Testnet ↗</a>}<button className="text-link" disabled={tx.checking} onClick={()=>void tx.refresh()}>Kiểm tra trạng thái giao dịch</button></div>}
  </div>;
}

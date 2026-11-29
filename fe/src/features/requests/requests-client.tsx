'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import type {RequestsContext,TripView,RequestView,RequestAction,DirectRequestInput,TxStatus} from '@tourpay/shared-types';
import {apiRequest} from '../../services/api-client';
import {tripsApi} from '../../services/trips-api';
import {useTransaction} from '../../hooks/use-transaction';
import {transactionRoute} from '../../services/transaction-route';
import {useWallet} from '../wallet/wallet-provider';
import {useAuth} from '../auth/auth-provider';
import {SignInRequired} from '../trips/trips-client';
import {displayFundAmount} from '../funds/fund-panel';
import {RequestForm} from './request-form';
import {ApprovalPanel,RequestSummary,requestStates} from './approval-panel';
import {TransactionFailureDetail,SignatureWaitControls,SignatureRecoveryNotice,signatureWaitMessage} from '../wallet/signature-wait';
function message(e:unknown){const wait=signatureWaitMessage(e);if(wait)return wait;const s=e instanceof Error?e.message:'Không thực hiện được thao tác';if(/rejected|denied|declined/i.test(s))return 'Bạn đã từ chối ký trong ví. Có thể tiếp tục cùng giao dịch khi sẵn sàng.';if(/Connection not found|Connect the mobile wallet again/i.test(s))return 'Varial không còn kết nối cho ví này. Vào Ví cá nhân, chọn đúng tài khoản rồi kết nối lại.';if(/fetch|network/i.test(s))return 'Chưa đọc được kết quả. Hãy kiểm tra trạng thái giao dịch đang mở trước khi thử khoản mới.';return s;}
const statusText:Record<TxStatus,string>={PREPARED:'Chờ ký · Chưa gửi lên Stellar',SUBMITTED:'Đã gửi · Đang đối soát',PENDING:'Đã gửi · Chờ Stellar xác nhận',UNKNOWN:'Chưa xác định kết quả trên Stellar',SUCCESS:'Giao dịch thành công',FAILED:'Giao dịch thất bại',EXPIRED:'Giao dịch hết hạn · Không được ghi nhận'};
const actionNames:Record<RequestAction['action'],string>={CREATE_REQUEST:'Tạo yêu cầu',REVISE_REQUEST:'Sửa yêu cầu',APPROVE_REQUEST:'Duyệt yêu cầu',REJECT_REQUEST:'Từ chối yêu cầu',CANCEL_REQUEST:'Hủy yêu cầu',EXPIRE_REQUEST:'Giải phóng yêu cầu hết hạn',EXECUTE_REQUEST:'Thanh toán yêu cầu'};
function resumableDetails(action:RequestAction,context:RequestsContext,address:string):RequestView|null {
  const input=action.input,existing=context.requests.find(r=>r.id===input.requestId),now=BigInt(context.chainTimestamp);
  if(action.action==='CREATE_REQUEST'||action.action==='REVISE_REQUEST'){
    if(action.action==='CREATE_REQUEST'?!!existing:!existing||existing.version!==action.input.expectedVersion||existing.creatorAddress!==address||!['PENDING','APPROVED'].includes(existing.state)||now>=BigInt(existing.expiresAt))return null;
    return {id:input.requestId,fundId:context.fund.id,creatorAddress:address,token:'DEMOUSD',version:action.action==='REVISE_REQUEST'?action.input.expectedVersion+1:1,state:'PENDING',input:action.input.request,approvalAddresses:[],createdAt:context.chainTimestamp,expiresAt:(now+86400n).toString(),paidAt:null,reason:null,expenseId:null};
  }
  if(!existing||existing.version!==action.input.expectedVersion)return null;
  const open=['PENDING','APPROVED'].includes(existing.state),expired=now>=BigInt(existing.expiresAt),creator=existing.creatorAddress===address;
  const valid=action.action==='EXPIRE_REQUEST'?open&&expired:open&&!expired&&(action.action==='EXECUTE_REQUEST'?existing.state==='APPROVED':action.action==='APPROVE_REQUEST'?existing.state==='PENDING'&&!creator&&!existing.approvalAddresses.includes(address):action.action==='CANCEL_REQUEST'?creator:!creator);
  return valid?existing:null;
}
function FundTotals({context}:{context:RequestsContext}){const f=context.fund;return <div className="request-totals"><div className="wallet-information-card"><p>Số dư quỹ</p><strong>{displayFundAmount(f.balanceAtomic)} DEMOUSD</strong></div><div className="wallet-information-card"><p>Đã giữ cho yêu cầu</p><strong>{displayFundAmount(f.reservedAtomic)} DEMOUSD</strong></div><div className="wallet-hero"><p>KHẢ DỤNG</p><h2>{displayFundAmount(f.availableAtomic??(BigInt(f.balanceAtomic)-BigInt(f.reservedAtomic)).toString())} DEMOUSD</h2></div></div>;}
export function RequestsClient({tripId}:{tripId:string}){
  const auth=useAuth(),wallet=useWallet(),[offset,setOffset]=useState(0);
  const trip=useQuery({queryKey:['trip',tripId,auth.session?.userId],queryFn:()=>tripsApi.get(tripId),enabled:!!auth.session,retry:false});
  const data=useQuery({queryKey:['requests',tripId,auth.session?.userId,offset],queryFn:()=>apiRequest<RequestsContext>(`/v1/trips/${tripId}/requests?offset=${offset}`),enabled:!!auth.session&&!!trip.data,retry:false,refetchInterval:10000});
  if(!auth.session)return <SignInRequired/>;
  if(trip.error||data.error)return <div className="trip-stack"><p className="tp-error" role="alert">{message(trip.error??data.error)}</p><Link className="text-link" href={`/trips/${tripId}`}>Về chuyến đi</Link><button className="text-link" onClick={()=>{void trip.refetch();void data.refetch();}}>Thử đọc lại</button></div>;
  if(trip.isPending||data.isPending||!trip.data||!data.data)return <p>Đang xác minh yêu cầu chi trên Stellar…</p>;
  const context=data.data;
  return <section className="trip-stack"><div className="wallet-page-heading"><Link className="text-link" href={`/trips/${tripId}`}>‹ {trip.data.name}</Link><h1>Yêu cầu chi</h1><p>Hai người cùng duyệt · Chi đúng nội dung</p></div><FundTotals context={context}/>
    {wallet.session?.address===auth.session.address?<RequestWorkspace key={`${tripId}:${wallet.session.address}`} trip={trip.data} context={context} onRefresh={()=>void data.refetch()}/>:<><div className="wallet-information-card wallet-notice"><p>Kết nối lại đúng ví đã đăng nhập để tạo, duyệt hoặc thanh toán.</p><Link className="text-link" href="/">Kết nối ví</Link></div>{context.requests.map(r=><ApprovalPanel key={r.id} request={r} actor={auth.session!.address} chainTimestamp={context.chainTimestamp} busy readOnly onAction={()=>{}} onEdit={()=>{}}/>)}</>}
    <div className="section-heading"><button className="text-link" disabled={offset===0||data.isFetching} onClick={()=>setOffset(Math.max(0,offset-20))}>Trang trước</button><button className="text-link" disabled={context.nextOffset===null||data.isFetching} onClick={()=>setOffset(context.nextOffset??offset)}>Trang tiếp</button></div>
  </section>;
}
export function RequestWorkspace({trip,context,onRefresh}:{trip:TripView;context:RequestsContext;onRefresh:()=>void}){
  const {session,adapter}=useWallet(),auth=useAuth(),client=useQueryClient(),address=session!.address;
  const tx=useTransaction(address,adapter,auth.session?.address===address),[selected,setSelected]=useState<string|null>(null),[editing,setEditing]=useState<RequestView|null|false>(false),[review,setReview]=useState<DirectRequestInput|null>(null),[error,setError]=useState<string|null>(null),[submittedForm,setSubmittedForm]=useState<RequestAction|null>(null);
  const blocked=tx.busy||!!tx.walletRecovery||!!tx.pendingAction||!!(tx.view&&['SUBMITTED','PENDING','UNKNOWN'].includes(tx.view.status));
  const request=context.requests.find(r=>r.id===selected)??context.requests[0],action=tx.pendingAction??tx.action;
  const thisRequest=!!action&&'tripId' in action.input&&action.input.tripId===trip.id&&action.input.contractId===context.contractId&&action.input.fundId===context.fund.id&&action.action.endsWith('_REQUEST');
  const pending=thisRequest&&tx.pendingAction?tx.pendingAction as RequestAction:null,resumeDetails=pending?resumableDetails(pending,context,address):null;
  const hasPending=!!tx.pendingAction,staleSuccess=hasPending&&tx.view?.status==='SUCCESS';
  useEffect(()=>{if(tx.view?.status==='SUCCESS'&&thisRequest&&!hasPending){for(const key of [['requests',trip.id],['fund',trip.id],['trip',trip.id],['trips']])void client.invalidateQueries({queryKey:key});}},[tx.view?.status,tx.view?.intentId,thisRequest,hasPending,trip.id,client]);
  // A lost submit reply can be resolved by a later receipt. Reset this component's
  // submitted form before rendering; clearing the marker prevents repeated resets.
  if(tx.view?.status==='SUCCESS'&&!hasPending&&submittedForm&&JSON.stringify(action)===JSON.stringify(submittedForm)){
    setSelected(submittedForm.input.requestId);setEditing(false);setReview(null);setError(null);setSubmittedForm(null);
  }
  async function send(value:RequestAction){setError(null);try{return await tx.execute(value);}catch(e){setError(message(e));return null;}}
  async function confirm(){if(!review||blocked)return;const requestId=editing?editing.id:(crypto.getRandomValues(new BigUint64Array(1))[0]||1n).toString();const input={tripId:trip.id,fundId:context.fund.id,contractId:context.contractId,requestId,request:review};const value:RequestAction=editing?{action:'REVISE_REQUEST',input:{...input,expectedVersion:editing.version}}:{action:'CREATE_REQUEST',input};setSubmittedForm(value);const result=await send(value);if(result){setEditing(false);setReview(null);setSelected(requestId);setSubmittedForm(null);}}
  function act(kind:RequestAction['action'],reason?:string){if(!request||blocked)return;const input={tripId:trip.id,fundId:context.fund.id,contractId:context.contractId,requestId:request.id,expectedVersion:request.version};if(kind==='REJECT_REQUEST')void send({action:kind,input:{...input,reason:reason??''}});else if(['APPROVE_REQUEST','CANCEL_REQUEST','EXPIRE_REQUEST','EXECUTE_REQUEST'].includes(kind))void send({action:kind,input} as RequestAction);}
  const preview:RequestView|null=review?{id:editing?editing.id:'Mới',fundId:context.fund.id,creatorAddress:address,token:'DEMOUSD',version:editing?editing.version+1:1,state:'PENDING',input:review,approvalAddresses:[],createdAt:context.chainTimestamp,expiresAt:(BigInt(context.chainTimestamp)+86400n).toString(),paidAt:null,reason:null,expenseId:null}:null;
  return <div className="trip-stack"><div className="section-heading"><button className="tp-button primary create-request" disabled={blocked} onClick={()=>{setEditing(null);setReview(null);setError(null);setSubmittedForm(null);}}>+ Tạo yêu cầu chi</button><button className="text-link" disabled={tx.busy} onClick={()=>{onRefresh();void tx.refresh();}}>Làm mới</button></div>
    <SignatureRecoveryNotice recovery={tx.waitingForSignature?null:tx.walletRecovery} checking={tx.checking} onCheck={()=>void tx.refresh()} onReconnect={()=>adapter.disconnect()}/>
    {editing!==false&&<><div hidden={!!preview}><RequestForm key={editing?.id??'new'} members={context.fund.memberAddresses} initial={editing??undefined} onReview={setReview} onCancel={()=>{setEditing(false);setReview(null);setSubmittedForm(null);}}/></div>{preview&&<div className="wallet-information-card trip-stack request-review"><h2>Xem lại trước khi ký</h2><RequestSummary request={preview}/><p className="support-text">Hai thành viên khác bạn cần duyệt đúng nội dung này. Tiền được giữ khi đủ hai lượt duyệt; tạo yêu cầu chưa chuyển tiền.</p><button className="tp-button primary" disabled={blocked} onClick={()=>void confirm()}>{editing?'Ký tạo phiên bản mới':'Ký tạo yêu cầu'}</button><button className="tp-button secondary" disabled={blocked} onClick={()=>setReview(null)}>Quay lại chỉnh sửa</button></div>}</>}
    {editing===false&&<div className="requests-layout"><div className="trip-stack">{!context.requests.length?<div className="wallet-information-card wallet-notice"><h3>Chưa có yêu cầu chi</h3><p>Tạo khoản chi đầu tiên để cả nhóm xem và duyệt.</p></div>:context.requests.map(r=><button className={`wallet-information-card request-list-card${request?.id===r.id?' selected':''}`} key={r.id} onClick={()=>setSelected(r.id)}><div className="section-heading"><strong>{r.input.memo||'Yêu cầu chi'}</strong><span>v{r.version}</span></div><strong>{displayFundAmount(r.input.amountAtomic)} DEMOUSD</strong><span>{requestStates[r.state]} · {r.approvalAddresses.length}/2 duyệt</span></button>)}</div>{request&&<ApprovalPanel key={`${request.id}:${request.version}`} request={request} actor={address} chainTimestamp={context.chainTimestamp} busy={blocked} onAction={act} onEdit={()=>{setEditing(request);setReview(null);setSubmittedForm(null);}}/>}</div>}
    {(error||tx.error)&&<div className="tp-error" role="alert">{error??message(tx.error)}{/Connection|kết nối/.test(error??message(tx.error))&&<p><Link className="text-link" href="/">Về Ví cá nhân để kết nối lại</Link></p>}</div>}
    {(thisRequest||tx.pendingAction)&&<section aria-label="Giao dịch đang mở" className="wallet-information-card transaction-status" aria-live="polite"><h3>{tx.busy?'Đang xử lý · Kiểm tra yêu cầu ký trong ví':staleSuccess?'Chờ ký · Chưa gửi lên Stellar':tx.view?statusText[tx.view.status]:'Đang chuẩn bị giao dịch'}</h3>
      <SignatureWaitControls waiting={tx.waitingForSignature} onStop={tx.cancelSignatureWait}/>
      {tx.pendingAction&&(!tx.view||tx.view.status==='PREPARED'||staleSuccess)&&(pending?<><h3>{actionNames[pending.action]} · #{pending.input.requestId}</h3>{resumeDetails?<><RequestSummary request={resumeDetails}/>{pending.action==='REJECT_REQUEST'&&<p>Lý do từ chối: {pending.input.reason}</p>}{!tx.walletRecovery&&<button className="tp-button secondary" disabled={tx.busy} onClick={()=>void send(pending)}>Tiếp tục giao dịch đang mở</button>}</>:<p className="support-text">Chưa có nội dung đúng phiên bản cho yêu cầu đang chờ, hoặc trạng thái đã đổi. Làm mới và mở trang danh sách chứa yêu cầu #{pending.input.requestId}; kiểm tra trạng thái giao dịch trước khi ký tiếp.</p>}</>:<Link className="text-link" href={transactionRoute(tx.pendingAction)}>Mở màn hình của giao dịch đang chờ</Link>)}
      {tx.view?.txHash&&!tx.busy&&!['PREPARED','EXPIRED'].includes(tx.view.status)&&!staleSuccess&&<a className="text-link" href={`https://stellar.expert/explorer/testnet/tx/${tx.view.txHash}`} target="_blank" rel="noreferrer">Xem giao dịch trên Testnet ↗</a>}
      <TransactionFailureDetail code={tx.view?.errorCode}/>{tx.view?.status==='UNKNOWN'&&<p className="support-text">Giữ nguyên yêu cầu này để tra kết quả; không tạo khoản thanh toán khác khi chưa rõ.</p>}
      <button className="text-link check-status" disabled={tx.checking} onClick={()=>void tx.refresh()}>Kiểm tra trạng thái giao dịch</button>
    </section>}
  </div>;
}

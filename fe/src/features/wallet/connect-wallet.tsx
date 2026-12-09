'use client';
import {SimulatedAccounts} from '../ramps/simulated-accounts';

import Link from 'next/link';
import {AbandonPrepared} from './abandon-prepared';
import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { TxStatus } from '@tourpay/shared-types';
import { readBalances, readDemoConfig } from '../../services/api-client';
import { useTransaction } from '../../hooks/use-transaction';
import {transactionRoute} from '../../services/transaction-route';
import {TransactionFailureDetail,SignatureWaitControls,SignatureRecoveryNotice,signatureWaitMessage} from './signature-wait';
import { useWallet, type WalletMethod } from './wallet-provider';
import { WalletConnectPairing } from './walletconnect-pairing';
import { WalletLoginPanel } from '../auth/wallet-login-panel';
import { useAuth } from '../auth/auth-provider';
import {UiIcon,WalletIllustration} from '../presentation/ui-icon';
const statusLabels:Record<TxStatus,string>={CANCELLED:'Đã bỏ lượt ký · Chưa gửi lên Stellar',PREPARED:'Chờ ký và gửi giao dịch',SUBMITTED:'Đã gửi · đang đối soát',PENDING:'Đang chờ mạng xác nhận',UNKNOWN:'Chưa xác định · cần kiểm tra lại',SUCCESS:'Giao dịch thành công',FAILED:'Giao dịch thất bại trên mạng',EXPIRED:'Giao dịch hết hạn, chưa được mạng ghi nhận'};
function message(error:unknown) {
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
export function ConnectWallet() {
  const {adapter,session,pairingUri,method,selectWallet}=useWallet();
  const [busy,setBusy]=useState(false),[error,setError]=useState<unknown>(null);
  async function connect(method:WalletMethod) {setBusy(true);setError(null);try{const target=await selectWallet(method);await target.connect();}catch(error){setError(error);}finally{setBusy(false);}}
  const cancel=useCallback(()=>{void adapter.disconnect();},[adapter]);
  const connectionFailed=error!=null && !session;
  return <>
    <div className={`wallet-page-heading${!session?' connection-heading':''}`}>
      <h1>{session?'Kết nối thành công':connectionFailed?'Lỗi kết nối ví':'Kết nối ví'}</h1>
      <p>{session?'Đi cùng nhau · Chi rõ ràng':'Bắt đầu chuyến đi, quản lý quỹ cùng nhau.'}</p>
    </div>
    <div className={`wallet-layout${!session?' wallet-disconnected':''}`}><section className="connection-card" aria-label="Kết nối ví cá nhân">
      {!session&&<WalletIllustration/>}
      <div className="connection-panel">
      {session&&
      <div className={`wallet-hero${connectionFailed?' connection-failed':''}`}>
        <p>{session?'KẾT NỐI THÀNH CÔNG':connectionFailed?'CHƯA KẾT NỐI':'VÍ CÁ NHÂN'}</p>
        <h2>{session?'Ví đã sẵn sàng':connectionFailed?'Thử lại nhé':'Kết nối an toàn'}</h2>
        <p>{session?`${session.address.slice(0,6)}…${session.address.slice(-4)} · Stellar Testnet`:connectionFailed?'Kiểm tra lại ví và kết nối của bạn.':'Tài khoản demo · Mạng thử nghiệm'}</p>
      </div>}
      {connectionFailed?<div className="wallet-information-card wallet-notice" role="alert"><h3>Kết nối chưa hoàn tất</h3><p>{message(error)}</p></div>:<><div className="wallet-information-card">
        {session?<><p className="connection-status">Đã kết nối{method==='walletconnect'?' · Ví điện thoại':''}</p><p className="public-address">{session.address}</p></>:null}
        <div className="wallet-network-row"><div className="network-label"><span/> Stellar Testnet</div>{!session&&<span className="asset-label">USDC</span>}</div>
      </div>
      <div className="wallet-information-card wallet-notice">
        <h3>{session?'Bạn kiểm soát mọi giao dịch':'Không yêu cầu khóa bí mật'}</h3>
        <p>{session?'Luôn kiểm tra số tiền và người nhận trước khi ký.':'Khóa riêng và cụm từ khôi phục được giữ trong ví của bạn.'}</p>
      </div></>}
      {session&&<WalletLoginPanel/>}
      {session ? <button className="tp-button secondary" disabled={busy} onClick={()=>void adapter.disconnect()}>Ngắt kết nối</button> : <>
        <button className="tp-button primary wallet-connect-mobile" disabled={busy} onClick={()=>void connect('walletconnect')}><UiIcon name="wallet"/><span>{busy && method==='walletconnect'?'Đang chờ ví điện thoại…':connectionFailed?'Thử lại · iPhone / WalletConnect':'Kết nối ví iPhone / WalletConnect'}</span></button>
        <button className="tp-button secondary wallet-connect-extension" disabled={busy} onClick={()=>void connect('extension')}><UiIcon name="wallet"/>{busy && method==='extension'?'Đang mở ví…':connectionFailed?'Thử lại · Varial / Freighter':'Kết nối Varial / Freighter'}</button>
        <p className="support-text extension-help">Tiện ích ví trên Chrome hoặc Edge máy tính. <a className="text-link" href="https://chromewebstore.google.com/detail/varial-wallet/bcacfldlkkdogcmkkibnjlakofdplcbk" target="_blank" rel="noreferrer">Cài đặt ví ↗</a></p>
        {busy && !pairingUri && <button className="text-link check-status" onClick={cancel}>Hủy kết nối</button>}
      </>}
      {pairingUri && <WalletConnectPairing key={pairingUri.split('@')[0]} uri={pairingUri} onCancel={cancel}/>}
      {error!=null && !connectionFailed && <p role="alert" className="tp-error">{message(error)}</p>}
      </div>
    </section>{session ? <WalletActions key={session.address} address={session.address}/> : <section className="tp-card steps-card"><p className="eyebrow">ĐI CÙNG TOURPAY</p><h2>Chuyến đi vui hơn,<br/>chi tiêu rõ ràng hơn.</h2><ol className="setup-steps"><li><span>01</span><div><strong>Kết nối ví của bạn</strong><p>Bạn luôn kiểm soát tài khoản và chữ ký của mình.</p></div></li><li><span>02</span><div><strong>Tạo chuyến đi cùng nhóm</strong><p>Mời thành viên, góp quỹ và theo dõi đóng góp.</p></div></li><li><span>03</span><div><strong>Cùng duyệt, cùng theo dõi</strong><p>Thanh toán, hóa đơn và quyết toán trong một nơi.</p></div></li></ol></section>}</div>
  </>;
}
function WalletActions({address}:{address:string}) {
  const {adapter}=useWallet();
  const auth=useAuth();
  const config=useQuery({queryKey:['demo-config'],queryFn:readDemoConfig,retry:false});
  const balances=useQuery({queryKey:['wallet',address,'balances'],queryFn:()=>readBalances(address),retry:1,retryDelay:1000});
  const assetCode=config.data?.assetCode??'USDC',assetBalance=balances.data?.assetBalance??balances.data?.demoUsdBalance??'0';
  const transaction=useTransaction(address,adapter,auth.session?.address===address);
  const [localError,setLocalError]=useState<unknown>(null);
  const view=transaction.view;
  const unsettled=!!view && !['SUCCESS','FAILED','EXPIRED','CANCELLED'].includes(view.status);
  const blocked=transaction.offline||auth.session?.address!==address || transaction.busy || !!transaction.walletRecovery || (unsettled && view.status!=='PREPARED');
  const execute=async(kind:'trustline'|'transfer'|'resume')=>{
    setLocalError(null);
    try {
      const action=kind==='resume'?transaction.pendingAction:kind==='trustline'?{action:'ADD_TRUSTLINE' as const,input:{}}:config.data?.merchantAddress?{action:'DEMO_TRANSFER' as const,input:{recipient:config.data.merchantAddress,amountAtomic:'10000000'}}:null;
      if(action) await transaction.execute(action);
    }catch(error){setLocalError(error);}
  };
  return <section className="tp-card actions-card"><div className="section-heading"><h2>Ví Testnet</h2><button className="text-link" disabled={balances.isFetching} onClick={()=>void Promise.all([balances.refetch(),config.refetch(),transaction.refresh()])}>Làm mới</button></div>
    <SignatureRecoveryNotice recovery={transaction.waitingForSignature||auth.busy?null:transaction.walletRecovery} checking={transaction.checking} onCheck={()=>void transaction.refresh()} onReconnect={()=>adapter.disconnect()}/>
    {balances.isPending?<p className="description">Đang đọc số dư…</p>:balances.error?<p role="alert" className="tp-error">{message(balances.error)}</p>:<><div className="balance-panel"><p>Số dư {assetCode}</p><strong>{assetBalance}</strong><small>{balances.data?.xlmBalance ?? '0'} XLM · dùng cho phí mạng</small></div>
      {!balances.data?.funded && <p className="tp-error">Ví chưa có XLM Testnet. Hãy cấp XLM thử trước khi ký giao dịch.</p>}
      {config.isPending?<p>Đang tải thông tin tài sản…</p>:!config.data?.ready?<p role="alert" className="tp-error">Chưa tải được cấu hình {assetCode}. Hãy kiểm tra API và thiết lập Testnet.</p>:!balances.data?.trustline?<><h3>Thêm {assetCode} vào ví</h3><p className="description">Xác nhận trustline trong ví để nhận tài sản thử nghiệm.</p><button className="tp-button primary" disabled={blocked || !balances.data?.funded || !!transaction.pendingAction} onClick={()=>void execute('trustline')}>Cho phép nhận {assetCode}</button></>:<><h3>Gửi thử đến cửa hàng</h3><p className="description">Chuyển <strong>1 {assetCode}</strong> từ ví cá nhân đến ví cửa hàng demo.</p><details className="recipient-details"><summary>Xem địa chỉ nhận</summary><p className="public-address">{config.data.merchantAddress}</p></details><button className="tp-button primary" disabled={blocked || !!transaction.pendingAction || !balances.data?.funded || Number(assetBalance)<1} onClick={()=>void execute('transfer')}>Ký và gửi 1 {assetCode}</button>{Number(assetBalance)===0 && <p className="support-text">Đã có trustline. Hãy nhận {assetCode} rồi làm mới số dư. {assetCode==='USDC'&&<a className="text-link" href="https://faucet.circle.com/" target="_blank" rel="noreferrer">Nhận USDC Testnet từ Circle ↗</a>}</p>}</>}
    </>}
    {auth.session?.address===address&&<SimulatedAccounts address={address}/>}
    <div aria-live="polite" className="transaction-status">
      {transaction.busy && <p>Đang xử lý… Hãy kiểm tra cửa sổ ví nếu có yêu cầu ký.</p>}
      <SignatureWaitControls waiting={transaction.waitingForSignature} onStop={transaction.cancelSignatureWait}/>
      {view && <><h3 className={view.status==='SUCCESS'?'success-text':''}>{statusLabels[view.status]}</h3><TransactionFailureDetail code={view.errorCode}/>{view.txHash && !transaction.busy && !['PREPARED','EXPIRED','CANCELLED'].includes(view.status) && <a className="text-link" href={`https://stellar.expert/explorer/testnet/tx/${view.txHash}`} target="_blank" rel="noreferrer">Xem giao dịch trên Testnet ↗</a>}{view.status==='UNKNOWN' && <p className="support-text">Chưa có kết quả cuối cùng. Hãy tra lại giao dịch này; không gửi thêm khoản mới.</p>}</>}
      <AbandonPrepared tx={transaction} onAbandoned={()=>setLocalError(null)}/>
      {transaction.pendingAction && !transaction.walletRecovery && (!view || view.status==='PREPARED') && ('tripId' in transaction.pendingAction.input||transaction.pendingAction.action==='CREATE_ORDER'?<Link className="text-link" href={transactionRoute(transaction.pendingAction)}>Mở giao dịch đang chờ</Link>:<button className="tp-button secondary" disabled={transaction.busy} onClick={()=>void execute('resume')}>Tiếp tục giao dịch đang mở</button>)}
      {(view || transaction.pendingAction) && <button className="text-link check-status" disabled={transaction.checking} onClick={()=>void transaction.refresh()}>Kiểm tra trạng thái giao dịch</button>}
      {(localError || transaction.error) && <p role="alert" className="tp-error">{message(localError || transaction.error)}</p>}
    </div>
  </section>;
}

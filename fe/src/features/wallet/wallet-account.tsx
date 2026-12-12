'use client';
import Link from 'next/link';
import {readVerifiedWalletBalances} from '../profile/profile-wallet-summary';
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import type {TxStatus} from '@tourpay/shared-types';
import {readDemoConfig} from '../../services/api-client';
import {useTransaction} from '../../hooks/use-transaction';
import {transactionRoute} from '../../services/transaction-route';
import {AbandonPrepared} from './abandon-prepared';
import {useWallet} from './wallet-provider';
import {useAuth} from '../auth/auth-provider';
import {walletMessage as message} from './wallet-message';
import {TransactionFailureDetail,SignatureWaitControls,SignatureRecoveryNotice} from './signature-wait';
const statusLabels:Record<TxStatus,string>={CANCELLED:'Đã bỏ lượt ký · Chưa gửi lên Stellar',PREPARED:'Chờ ký và gửi giao dịch',SUBMITTED:'Đã gửi · đang đối soát',PENDING:'Đang chờ mạng xác nhận',UNKNOWN:'Chưa xác định · cần kiểm tra lại',SUCCESS:'Giao dịch thành công',FAILED:'Giao dịch thất bại trên mạng',EXPIRED:'Giao dịch hết hạn, chưa được mạng ghi nhận'};
export function WalletAccount({address}:{address:string}) {
  const {adapter,session}=useWallet();
  const auth=useAuth();
  const config=useQuery({queryKey:['demo-config'],queryFn:readDemoConfig,retry:false});
  const balances=useQuery({queryKey:['wallet',address,'balances'],queryFn:()=>readVerifiedWalletBalances(address),retry:false});
  const assetCode=config.data?.assetCode??'USDC',assetBalance=balances.data?.assetBalance??balances.data?.demoUsdBalance??'0';
  const sameWallet=session?.address===address&&auth.session?.address===address;
  const transaction=useTransaction(address,adapter,sameWallet);
  const [localError,setLocalError]=useState<unknown>(null);
  const view=transaction.view;
  const unsettled=!!view && !['SUCCESS','FAILED','EXPIRED','CANCELLED'].includes(view.status);
  const blocked=transaction.offline||!sameWallet || transaction.busy || !!transaction.walletRecovery || (unsettled && view.status!=='PREPARED');
  const execute=async(kind:'trustline'|'resume')=>{
    setLocalError(null);
    try {
      const action=kind==='resume'?transaction.pendingAction:{action:'ADD_TRUSTLINE' as const,input:{}};
      if(action) await transaction.execute(action);
    }catch(error){setLocalError(error);}
  };
  if(!sameWallet)return <div className="wallet-notice"><p>Kết nối lại đúng ví hồ sơ để cho phép nhận USDC hoặc tiếp tục lượt ký.</p><Link href="/" className="text-link">Kết nối ví</Link></div>;
  return <div className="trip-stack wallet-account-controls" id="wallet-controls">
    <SignatureRecoveryNotice recovery={transaction.waitingForSignature||auth.busy?null:transaction.walletRecovery} checking={transaction.checking} onCheck={()=>void transaction.refresh()} onReconnect={()=>adapter.disconnect()}/>
    {balances.error?<p role="alert" className="tp-error">{message(balances.error)}</p>:balances.data&&<>
      {!balances.data.funded&&<p className="tp-error">Ví chưa có XLM Testnet. Hãy cấp XLM thử trước khi ký giao dịch.</p>}
      {config.isPending?<p>Đang tải thông tin tài sản…</p>:!config.data?.ready?<div><p role="alert" className="tp-error">Chưa tải được cấu hình {assetCode}.</p><button type="button" className="text-link" disabled={config.isFetching} onClick={()=>void config.refetch()}>Thử lại cấu hình ví</button></div>:!balances.data.trustline?<><p>Cho phép nhận {assetCode} để sử dụng tài sản này trong ví.</p><button type="button" className="tp-button primary" disabled={blocked||!balances.data.funded||!!transaction.pendingAction} onClick={()=>void execute('trustline')}>Cho phép nhận {assetCode}</button></>:Number(assetBalance)===0&&assetCode==='USDC'&&<a className="text-link" href="https://faucet.circle.com/" target="_blank" rel="noreferrer">Nhận USDC Testnet từ Circle ↗</a>}
    </>}
    <div aria-live="polite" className="transaction-status">
      {transaction.busy && <p>Đang xử lý… Hãy kiểm tra cửa sổ ví nếu có yêu cầu ký.</p>}
      <SignatureWaitControls waiting={transaction.waitingForSignature} onStop={transaction.cancelSignatureWait}/>
      {view && <><h3 className={view.status==='SUCCESS'?'success-text':''}>{statusLabels[view.status]}</h3><TransactionFailureDetail code={view.errorCode}/>{view.txHash && !transaction.busy && !['PREPARED','EXPIRED','CANCELLED'].includes(view.status) && <a className="text-link" href={`https://stellar.expert/explorer/testnet/tx/${view.txHash}`} target="_blank" rel="noreferrer">Xem giao dịch trên Testnet ↗</a>}{view.status==='UNKNOWN' && <p className="support-text">Chưa có kết quả cuối cùng. Hãy tra lại giao dịch này; không gửi thêm khoản mới.</p>}</>}
      <AbandonPrepared tx={transaction} onAbandoned={()=>setLocalError(null)}/>
      {transaction.pendingAction && !transaction.walletRecovery && (!view || view.status==='PREPARED') && (!['ADD_TRUSTLINE','DEMO_TRANSFER'].includes(transaction.pendingAction.action)?<Link className="text-link" href={transactionRoute(transaction.pendingAction)}>Mở giao dịch đang chờ</Link>:<button className="tp-button secondary" disabled={blocked} onClick={()=>void execute('resume')}>Tiếp tục giao dịch đang mở</button>)}
      {(view || transaction.pendingAction) && <button className="text-link check-status" disabled={transaction.checking} onClick={()=>void transaction.refresh()}>Kiểm tra trạng thái giao dịch</button>}
      {(localError || transaction.error) && <p role="alert" className="tp-error">{message(localError || transaction.error)}</p>}
    </div>
  </div>;
}

'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { TxStatus } from '@tourpay/shared-types';
import { readBalances, readDemoConfig } from '../../services/api-client';
import { useTransaction } from '../../hooks/use-transaction';
import { useWallet } from './wallet-provider';
const statusLabels:Record<TxStatus,string>={PREPARED:'Chờ ký và gửi giao dịch',SUBMITTED:'Đã gửi · đang đối soát',PENDING:'Đang chờ mạng xác nhận',UNKNOWN:'Chưa xác định · cần kiểm tra lại',SUCCESS:'Giao dịch thành công',FAILED:'Giao dịch thất bại trên mạng',EXPIRED:'Giao dịch hết hạn, chưa được mạng ghi nhận'};
function message(error:unknown) {
  const value=error instanceof Error?error.message:'Không thực hiện được thao tác';
  if(/Failed to fetch|NetworkError|fetch failed/i.test(value)) return 'Tạm mất kết nối API. Bấm Làm mới để đọc lại số dư; không cần ký lại giao dịch đã thành công.';
  if(/select Testnet/.test(value)) return 'Hãy chuyển ví sang Testnet rồi kết nối lại.';
  if(/Install or unlock/.test(value)) return 'Hãy cài hoặc mở khóa Varial / Freighter trên trình duyệt này.';
  if(/rejected|denied|declined/i.test(value)) return 'Bạn đã từ chối thao tác trong ví. Có thể thử lại khi sẵn sàng.';
  if(/changed|cancelled/i.test(value)) return 'Ví hoặc mạng đã thay đổi. Hãy kết nối lại.';
  if(/unfinished/i.test(value)) return 'Có giao dịch chưa hoàn tất. Hãy kiểm tra trạng thái trước khi tạo giao dịch mới.';
  return value;
}
function WalletIcon() {return <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h15v13H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13v3M19 11h-5v5h7v-5h-2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><circle cx="17" cy="13.5" r=".8" fill="currentColor"/></svg>;}
export function ConnectWallet() {
  const {adapter,session}=useWallet();
  const [busy,setBusy]=useState(false),[error,setError]=useState<unknown>(null);
  async function connect() {setBusy(true);setError(null);try{await adapter.connect();}catch(error){setError(error);}finally{setBusy(false);}}
  return <div className="wallet-layout"><section className="tp-card connection-card">
    <div className="wallet-icon"><WalletIcon/></div><p className="eyebrow">VÍ CÁ NHÂN</p>
    <h1>Kết nối ví của bạn</h1><p className="description">Chuẩn bị DEMOUSD để cùng nhóm khám phá chuyến đi tiếp theo.</p>
    <div className="network-label"><span/> Stellar Testnet</div>
    {session ? <><p className="connection-status">Đã kết nối</p><p className="public-address">{session.address}</p><button className="tp-button secondary" disabled={busy} onClick={()=>void adapter.disconnect()}>Ngắt kết nối</button></> : <><button className="tp-button primary" disabled={busy} onClick={()=>void connect()}>{busy?'Đang mở ví…':'Kết nối Varial / Freighter'}</button><p className="support-text">Sử dụng tiện ích ví trên Chrome hoặc Edge máy tính.</p><a className="text-link" href="https://chromewebstore.google.com/detail/varial-wallet/bcacfldlkkdogcmkkibnjlakofdplcbk" target="_blank" rel="noreferrer">Cài đặt ví Varial ↗</a><p className="support-text">Trên điện thoại: phần ký giao dịch chưa được hỗ trợ trong bản này.</p></>}
    {error!=null && <p role="alert" className="tp-error">{message(error)}</p>}
    <p className="support-text safety-note">Chỉ dùng tài sản thử nghiệm. Khóa riêng và cụm từ khôi phục được giữ trong ví của bạn.</p>
  </section>{session ? <WalletActions key={session.address} address={session.address}/> : <section className="tp-card steps-card"><p className="eyebrow">BẮT ĐẦU VỚI TOURPAY</p><h2>Sẵn sàng cho chuyến đi</h2><ol className="setup-steps"><li><span>01</span><div><strong>Kết nối ví Testnet</strong><p>Chọn đúng tài khoản và mạng trong ví.</p></div></li><li><span>02</span><div><strong>Cho phép nhận DEMOUSD</strong><p>Ký xác nhận thêm tài sản vào ví.</p></div></li><li><span>03</span><div><strong>Thử gửi đến cửa hàng demo</strong><p>Xem trạng thái và số dư sau khi mạng xác nhận.</p></div></li></ol></section>}</div>;
}
function WalletActions({address}:{address:string}) {
  const {adapter}=useWallet();
  const config=useQuery({queryKey:['demo-config'],queryFn:readDemoConfig,retry:false});
  const balances=useQuery({queryKey:['wallet',address,'balances'],queryFn:()=>readBalances(address),retry:1,retryDelay:1000});
  const transaction=useTransaction(address,adapter);
  const [localError,setLocalError]=useState<unknown>(null);
  const view=transaction.view;
  const unsettled=!!view && !['SUCCESS','FAILED','EXPIRED'].includes(view.status);
  const blocked=transaction.busy || (unsettled && view.status!=='PREPARED');
  const execute=async(kind:'trustline'|'transfer'|'resume')=>{
    setLocalError(null);
    try {
      const action=kind==='resume'?transaction.pendingAction:kind==='trustline'?{action:'ADD_TRUSTLINE' as const,input:{}}:config.data?.merchantAddress?{action:'DEMO_TRANSFER' as const,input:{recipient:config.data.merchantAddress,amountAtomic:'10000000'}}:null;
      if(action) await transaction.execute(action);
    }catch(error){setLocalError(error);}
  };
  return <section className="tp-card actions-card"><div className="section-heading"><h2>Ví Testnet</h2><button className="text-link" disabled={balances.isFetching} onClick={()=>void Promise.all([balances.refetch(),config.refetch(),transaction.refresh()])}>Làm mới</button></div>
    {balances.isPending?<p className="description">Đang đọc số dư…</p>:balances.error?<p role="alert" className="tp-error">{message(balances.error)}</p>:<><div className="balance-panel"><p>Số dư DEMOUSD</p><strong>{balances.data?.demoUsdBalance ?? '0'}</strong><small>{balances.data?.xlmBalance ?? '0'} XLM · dùng cho phí mạng</small></div>
      {!balances.data?.funded && <p className="tp-error">Ví chưa có XLM Testnet. Hãy cấp XLM thử trước khi ký giao dịch.</p>}
      {config.isPending?<p>Đang tải thông tin tài sản…</p>:!config.data?.ready?<p role="alert" className="tp-error">Chưa tải được cấu hình DEMOUSD. Hãy kiểm tra API và thiết lập Testnet.</p>:!balances.data?.trustline?<><h3>Thêm DEMOUSD vào ví</h3><p className="description">Xác nhận trustline trong ví để nhận tài sản thử nghiệm.</p><button className="tp-button primary" disabled={blocked || !balances.data?.funded || !!transaction.pendingAction} onClick={()=>void execute('trustline')}>Cho phép nhận DEMOUSD</button></>:<><h3>Gửi thử đến cửa hàng</h3><p className="description">Chuyển <strong>1 DEMOUSD</strong> từ ví cá nhân đến ví cửa hàng demo.</p><details className="recipient-details"><summary>Xem địa chỉ nhận</summary><p className="public-address">{config.data.merchantAddress}</p></details><button className="tp-button primary" disabled={blocked || !!transaction.pendingAction || !balances.data?.funded || Number(balances.data?.demoUsdBalance ?? '0')<1} onClick={()=>void execute('transfer')}>Ký và gửi 1 DEMOUSD</button>{balances.data?.demoUsdBalance==='0.0000000' && <p className="support-text">Đã có trustline. Hãy nhận DEMOUSD từ bộ cấp token của dự án rồi làm mới số dư.</p>}</>}
    </>}
    <div aria-live="polite" className="transaction-status">
      {transaction.busy && <p>Đang xử lý… Hãy kiểm tra cửa sổ ví nếu có yêu cầu ký.</p>}
      {view && <><h3 className={view.status==='SUCCESS'?'success-text':''}>{statusLabels[view.status]}</h3>{view.txHash && <a className="text-link" href={`https://stellar.expert/explorer/testnet/tx/${view.txHash}`} target="_blank" rel="noreferrer">Xem giao dịch trên Testnet ↗</a>}{view.status==='UNKNOWN' && <p className="support-text">Chưa có kết quả cuối cùng. Hãy tra lại giao dịch này; không gửi thêm khoản mới.</p>}</>}
      {transaction.pendingAction && (!view || view.status==='PREPARED') && <button className="tp-button secondary" disabled={transaction.busy} onClick={()=>void execute('resume')}>Tiếp tục giao dịch đang mở</button>}
      {(view || transaction.pendingAction) && <button className="text-link check-status" disabled={transaction.busy} onClick={()=>void transaction.refresh()}>Kiểm tra trạng thái giao dịch</button>}
      {(localError || transaction.error) && <p role="alert" className="tp-error">{message(localError || transaction.error)}</p>}
    </div>
  </section>;
}

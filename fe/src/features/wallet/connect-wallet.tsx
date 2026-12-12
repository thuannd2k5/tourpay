'use client';
import {useCallback,useState} from 'react';
import {walletMessage as message} from './wallet-message';
import {useWallet,type WalletMethod} from './wallet-provider';
import {WalletConnectPairing} from './walletconnect-pairing';
import {WalletLoginPanel} from '../auth/wallet-login-panel';
import {UiIcon,WalletIllustration} from '../presentation/ui-icon';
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
    <div className={`wallet-layout${!session?' wallet-disconnected':' wallet-login-layout'}`}><section className="connection-card" aria-label="Kết nối ví cá nhân">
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
    </section>{!session&& <section className="tp-card steps-card"><p className="eyebrow">ĐI CÙNG TOURPAY</p><h2>Chuyến đi vui hơn,<br/>chi tiêu rõ ràng hơn.</h2><ol className="setup-steps"><li><span>01</span><div><strong>Kết nối ví của bạn</strong><p>Bạn luôn kiểm soát tài khoản và chữ ký của mình.</p></div></li><li><span>02</span><div><strong>Tạo chuyến đi cùng nhóm</strong><p>Mời thành viên, góp quỹ và theo dõi đóng góp.</p></div></li><li><span>03</span><div><strong>Cùng duyệt, cùng theo dõi</strong><p>Thanh toán, hóa đơn và quyết toán trong một nơi.</p></div></li></ol></section>}</div>
  </>;
}

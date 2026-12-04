'use client';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {isMobileWalletBrowser,VARIAL_MOBILE_NATIVE_LINK} from '../../services/varial-connect-link';
import type {WalletSigningRequest} from '../../services/walletconnect-port';
import {useOnline} from '../pwa/connectivity-banner';
import {useWallet} from './wallet-provider';
const subscribeDevice=()=>()=>{};
const mobileSnapshot=()=>isMobileWalletBrowser(navigator);
const serverSnapshot=()=>false;
type Props={request:WalletSigningRequest|null;canOpen:(id:number)=>boolean};

export function MobileSignatureHandoff({request,canOpen}:Props){
  const mobile=useSyncExternalStore(subscribeDevice,mobileSnapshot,serverSnapshot),online=useOnline();
  return mobile&&online&&request?<PendingHandoff key={request.id} request={request} canOpen={canOpen}/>:null;
}
function PendingHandoff({request,canOpen}:{request:WalletSigningRequest;canOpen:(id:number)=>boolean}){
  const [closed,setClosed]=useState(()=>request.expiresAt<=Date.now());
  const panel=useRef<HTMLElement>(null),scrolled=useRef(false);
  useEffect(()=>{const timer=setTimeout(()=>setClosed(true),Math.max(0,request.expiresAt-Date.now()));return()=>clearTimeout(timer);},[request.expiresAt]);
  useEffect(()=>{
    if(request.phase==='ready'&&!closed&&!scrolled.current){scrolled.current=true;panel.current?.scrollIntoView?.({block:'nearest',behavior:'instant'});}
  },[request.phase,closed]);
  return <section className="mobile-signature-handoff" ref={panel} aria-label="Xác nhận ví điện thoại">
    <h3>{request.kind==='message'?'Xác nhận đăng nhập trong Varial':'Xác nhận giao dịch trong Varial'}</h3>
    {closed?<p role="status">Lượt chờ này không còn chờ xác nhận hoặc đã hết hạn. Kiểm tra trạng thái và xử lý yêu cầu cũ trước khi ký tiếp.</p>:request.phase==='sending'?<p role="status">Đang gửi yêu cầu ký đến ví… Nút mở Varial sẽ sẵn sàng khi gửi xong.</p>:<>
      <a className="tp-button primary" href={VARIAL_MOBILE_NATIVE_LINK} onClick={event=>{
        if(Date.now()>=request.expiresAt||navigator.onLine===false||!canOpen(request.id)){event.preventDefault();setClosed(true);}
      }}>Mở Varial để xác nhận <span aria-hidden="true">↗</span></a>
      <p>Kiểm tra đúng tài khoản và nội dung trong ví. Sau khi ký hoặc từ chối, quay lại đúng tab/PWA TourPay này để xem kết quả.</p>
      <p className="support-text">Nút này chỉ mở ví cho yêu cầu đang chờ, không gửi thêm yêu cầu ký.</p>
    </>}
  </section>;
}
export function WalletSignatureHandoff({kind}:{kind?:WalletSigningRequest['kind']}={}){
  const wallet=useWallet();
  return <MobileSignatureHandoff request={wallet.method==='walletconnect'&&(!kind||wallet.signingRequest?.kind===kind)?wallet.signingRequest:null} canOpen={wallet.canOpenSigningRequest}/>;
}

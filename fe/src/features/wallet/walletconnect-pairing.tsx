'use client';
import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {isMobileWalletBrowser,varialPairingLink} from '../../services/varial-connect-link';
const subscribeDevice=()=>()=>{};
const mobileSnapshot=()=>isMobileWalletBrowser(navigator);
const serverSnapshot=()=>false;
export function WalletConnectPairing({uri,onCancel}:{uri:string;onCancel:()=>void}) {
  const [image,setImage]=useState<string|null>(null),[copied,setCopied]=useState(false),[error,setError]=useState(false);
  const mobile=useSyncExternalStore(subscribeDevice,mobileSnapshot,serverSnapshot);
  const panel=useRef<HTMLElement>(null);
  const [openExpired,setOpenExpired]=useState(false),[openDeadline]=useState(()=>Date.now()+300000);
  const nativeLink=openExpired?null:varialPairingLink(uri);
  useEffect(()=>{
    // The user just requested a connection; bring its explicit app-opening action into view.
    if(mobile)panel.current?.scrollIntoView?.({block:'start',behavior:'instant'});
  },[mobile]);
  useEffect(()=>{
    let active=true;
    void import('qrcode').then(module=>module.toDataURL(uri,{width:280,margin:2,errorCorrectionLevel:'M'})).then(value=>{if(active)setImage(value);}).catch(()=>{if(active)setError(true);});
    const expiry=Number(new URLSearchParams(uri.split('?')[1]).get('expiryTimestamp'))*1000;
    const delay=expiry>Date.now()?Math.min(expiry-Date.now(),300000):300000;
    const timer=setTimeout(onCancel,delay);
    return()=>{active=false;clearTimeout(timer);};
  },[uri,onCancel]);
  async function copy(){try {await navigator.clipboard.writeText(uri);setCopied(true);}catch{setError(true);}}
  const qrOptions=<>
    {image?<Image src={image} width={240} height={240} unoptimized alt="Mã QR WalletConnect để kết nối ví điện thoại"/>:<p>Đang tạo mã kết nối…</p>}
    <button type="button" className="tp-button secondary" onClick={()=>void copy()}>{copied?'Đã sao chép liên kết':'Sao chép liên kết kết nối'}</button>
    <p className="support-text">Mã QR dành cho ví quét từ màn hình khác. Chỉ dùng liên kết sao chép nếu ví của bạn có chức năng dán liên kết WalletConnect.</p>
  </>;
  return <section ref={panel} className={`pairing-panel${mobile?' pairing-mobile':''}`} aria-label="Kết nối ví điện thoại"><h3>{mobile?'Kết nối bằng Varial':'Quét bằng Varial trên điện thoại'}</h3>
    {mobile?<>
      <p className="support-text">Mở ứng dụng Varial ngay trên điện thoại này và xác nhận kết nối tài khoản Testnet.</p>
      {nativeLink&&<a className="tp-button primary open-wallet-link" href={nativeLink} onClick={event=>{
        // Recheck after backgrounding; do not await anything before the OS app handoff.
        if(Date.now()>=openDeadline||!varialPairingLink(uri)){event.preventDefault();setOpenExpired(true);}
      }}>Mở Varial để kết nối <span aria-hidden="true">↗</span></a>}
      {(!nativeLink||openExpired)&&<p role="alert" className="tp-error">Yêu cầu kết nối đã hết hạn hoặc không hợp lệ. Bấm Hủy kết nối, rồi kết nối lại để tạo yêu cầu mới.</p>}
      <p className="support-text">Sau khi xác nhận trong ví, quay lại đúng tab hoặc PWA TourPay này để tiếp tục đăng nhập. Mở ứng dụng chưa đồng nghĩa với đã xác nhận kết nối.</p>
      <p className="support-text">Nếu ứng dụng không mở, kiểm tra Varial đã được cài. <a className="text-link" href="https://varialwallet.com/" target="_blank" rel="noreferrer">Cài Varial ↗</a></p>
      <details className="pairing-fallback"><summary>Kết nối bằng mã QR hoặc liên kết</summary>{qrOptions}</details>
    </>:<><p className="support-text">Mở trình quét QR trong Varial trên điện thoại, quét mã bên dưới và xác nhận tài khoản Testnet.</p>{qrOptions}</>}
    {error && <p role="alert" className="tp-error">Không tạo được mã hoặc sao chép liên kết. Hãy thử kết nối lại.</p>}
    <button type="button" className="text-link check-status" onClick={onCancel}>Hủy kết nối</button>
  </section>;
}

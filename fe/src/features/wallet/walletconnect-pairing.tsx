'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
export function WalletConnectPairing({uri,onCancel}:{uri:string;onCancel:()=>void}) {
  const [image,setImage]=useState<string|null>(null),[copied,setCopied]=useState(false),[error,setError]=useState(false);
  useEffect(()=>{
    let active=true;
    void import('qrcode').then(module=>module.toDataURL(uri,{width:280,margin:2,errorCorrectionLevel:'M'})).then(value=>{if(active)setImage(value);}).catch(()=>{if(active)setError(true);});
    const expiry=Number(new URLSearchParams(uri.split('?')[1]).get('expiryTimestamp'))*1000;
    const delay=expiry>Date.now()?Math.min(expiry-Date.now(),300000):300000;
    const timer=setTimeout(onCancel,delay);
    return()=>{active=false;clearTimeout(timer);};
  },[uri,onCancel]);
  async function copy(){try {await navigator.clipboard.writeText(uri);setCopied(true);}catch{setError(true);}}
  return <section className="pairing-panel" aria-label="Kết nối ví điện thoại"><h3>Quét bằng Varial trên iPhone</h3><p className="support-text">Mở trình quét QR trong Varial và xác nhận tài khoản Testnet.</p>
    {image?<Image src={image} width={240} height={240} unoptimized alt="Mã QR WalletConnect để kết nối ví điện thoại"/>:<p>Đang tạo mã kết nối…</p>}
    <p className="support-text">Trên cùng iPhone, chụp ảnh mã QR này rồi dùng Varial quét từ ảnh. Xác nhận kết nối và quay lại tab TourPay ban đầu.</p>
    <button type="button" className="tp-button secondary" onClick={()=>void copy()}>{copied?'Đã sao chép liên kết':'Sao chép liên kết kết nối'}</button>
    {error && <p role="alert" className="tp-error">Không tạo được mã hoặc sao chép liên kết. Hãy thử kết nối lại.</p>}
    <button type="button" className="text-link check-status" onClick={onCancel}>Hủy kết nối</button>
  </section>;
}

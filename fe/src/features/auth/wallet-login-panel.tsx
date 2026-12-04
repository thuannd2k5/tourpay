'use client';
import Link from 'next/link';
import { useAuth } from './auth-provider';
import {WalletSignatureHandoff} from '../wallet/mobile-signature-handoff';
export function WalletLoginPanel(){
  const auth=useAuth();
  const error=auth.error instanceof Error?auth.error.message:null;
  return <section className="wallet-information-card auth-panel" aria-label="Đăng nhập TourPay">
    {auth.session?<><h3 className="success-text">Đã đăng nhập</h3><p>Bạn có thể quản lý chuyến đi và quỹ bằng ví này.</p><Link className="tp-button primary" href="/trips">Vào TourPay</Link><button className="text-link" disabled={auth.busy} onClick={()=>void auth.logout()}>Đăng xuất</button></>:<><h3>Đăng nhập TourPay</h3><p>Ký thông điệp xác nhận ví để quản lý chuyến đi. Chữ ký đăng nhập không chuyển tiền.</p><button className="tp-button primary" disabled={auth.busy} onClick={()=>void auth.login()}>{auth.busy?'Đang xác nhận đăng nhập…':'Đăng nhập bằng ví'}</button></>}
    {auth.busy&&<WalletSignatureHandoff kind="message"/>}
    {error&&<p role="alert" className="tp-error">{/reject|denied|declined/i.test(error)?'Bạn đã từ chối đăng nhập trong ví.':/changed/i.test(error)?'Ví đã thay đổi. Hãy đăng nhập lại.':error}</p>}
  </section>;
}

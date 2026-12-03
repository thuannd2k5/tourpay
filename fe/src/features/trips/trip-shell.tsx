'use client';
import {NotificationNav} from '../notifications/notifications-client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import {useAuth} from '../auth/auth-provider';
import {AppNavigation} from '../presentation/app-navigation';
import {UiIcon} from '../presentation/ui-icon';
export function TripShell({children,wallet=false}:{children:ReactNode;wallet?:boolean}) {
  const auth=useAuth();
  const navigation=!wallet||!!auth.session;
  return <div className={`app-frame${navigation?' has-navigation':' wallet-entry'}`}>
    <a className="skip-link" href="#page-content">Đến nội dung chính</a>
    {navigation&&<AppNavigation/>}
    <div className="app-workspace"><header className="tp-header"><Link href={navigation?'/trips':'/'} className="brand" aria-label="TourPay trang chủ">tourpay<span>.</span></Link>{navigation&&<div className="header-actions"><NotificationNav compact/><Link href="/profile" className="icon-button profile-shortcut" aria-label="Mở hồ sơ"><UiIcon name="user"/></Link></div>}</header><main id="page-content" className="tp-shell trip-shell" tabIndex={-1}>{children}</main></div>
  </div>;
}

import {NotificationNav} from '../notifications/notifications-client';
import Link from 'next/link';
import type { ReactNode } from 'react';
export function TripShell({children}:{children:ReactNode}) {
  return <main className="tp-shell trip-shell"><header className="tp-header"><Link href="/trips" className="brand" aria-label="TourPay chuyến đi">tourpay<span>.</span></Link><span className="demo-badge">Bản thử nghiệm</span></header><nav className="trip-navigation" aria-label="Điều hướng TourPay"><Link href="/">Ví cá nhân</Link><Link href="/trips">Chuyến đi</Link><Link href="/pay/scan">Quét QR</Link><Link href="/merchant">Cửa hàng</Link><NotificationNav/><Link href="/profile">Hồ sơ</Link><Link href="/settings">Cài đặt</Link><Link href="/onboarding">Hướng dẫn</Link></nav>{children}</main>;
}

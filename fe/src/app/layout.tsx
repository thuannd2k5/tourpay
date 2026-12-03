import type { Metadata,Viewport } from 'next';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './globals.css';
import './presentation.css';
import { Providers } from './providers';
import {AppSplash} from '../features/presentation/app-splash';
export const metadata: Metadata = { title: 'TourPay — Ví du lịch', description: 'Quỹ du lịch theo nhóm trên Stellar Testnet',applicationName:'TourPay',appleWebApp:{capable:true,title:'TourPay',statusBarStyle:'default'},icons:{icon:'/icons/tourpay-192.png',apple:'/icons/tourpay-180.png'} };
export const viewport:Viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#f6f4fa'};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="vi"><body><AppSplash/><Providers>{children}</Providers></body></html>;
}

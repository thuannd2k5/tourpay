import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';
export const metadata: Metadata = { title: 'TourPay — Mốc 1', description: 'Kiểm tra nền tảng TourPay' };
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="vi"><body><Providers>{children}</Providers></body></html>;
}

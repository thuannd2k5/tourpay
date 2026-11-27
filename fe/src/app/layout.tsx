import type { Metadata } from 'next';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './globals.css';
import { Providers } from './providers';
export const metadata: Metadata = { title: 'TourPay — Ví du lịch', description: 'Kết nối ví và thử DEMOUSD trên Stellar Testnet' };
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="vi"><body><Providers>{children}</Providers></body></html>;
}

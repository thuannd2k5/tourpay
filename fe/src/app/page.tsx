import Link from 'next/link';
import { ConnectWallet } from '../features/wallet/connect-wallet';
export default function Home() {
  return <main className="tp-shell"><header className="tp-header"><Link href="/" className="brand" aria-label="TourPay trang chủ">tourpay<span>.</span></Link><span className="demo-badge">Bản thử nghiệm</span></header><ConnectWallet/><footer className="tp-footer"><span>Ví ngân sách du lịch theo nhóm</span><Link href="/onboarding">Hướng dẫn bắt đầu</Link><Link href="/install">Cài TourPay</Link><Link href="/dev/health">Kiểm tra kết nối hệ thống</Link></footer></main>;
}

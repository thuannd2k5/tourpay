import Link from 'next/link';
import { ConnectWallet } from '../features/wallet/connect-wallet';
import {TripShell} from '../features/trips/trip-shell';
export default function Home() {
  return <TripShell wallet><ConnectWallet/><footer className="tp-footer"><span>Ví ngân sách du lịch theo nhóm</span><Link href="/onboarding">Hướng dẫn bắt đầu</Link><Link href="/install">Cài TourPay</Link><Link href="/dev/health">Kiểm tra kết nối hệ thống</Link></footer></TripShell>;
}

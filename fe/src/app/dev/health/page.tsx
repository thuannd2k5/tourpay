import Link from 'next/link';
import { HealthCheck } from '../../../components/health-check';
export default function HealthPage() {
  return <main className="mx-auto max-w-3xl px-5 py-16"><Link href="/" className="text-link">← TourPay</Link><h1 className="mt-4 text-3xl font-bold">Kiểm tra nền tảng dự án</h1><HealthCheck/></main>;
}

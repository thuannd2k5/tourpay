import { HealthCheck } from '../components/health-check';
export default function Home() {
  return <main className="mx-auto max-w-3xl px-5 py-16">
    <p className="text-sm font-bold text-[#1033ff]">TOURPAY · MỐC 1</p>
    <h1 className="mt-4 text-3xl font-bold">Kiểm tra nền tảng dự án</h1>
    <p className="mt-4 leading-7 text-slate-600">Trang kiểm tra kết nối. Giao diện nghiệp vụ theo Figma sẽ được triển khai ở các mốc tiếp theo.</p>
    <HealthCheck />
  </main>;
}

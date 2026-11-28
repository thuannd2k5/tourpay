'use client';
import { useQuery } from '@tanstack/react-query';
import { currentApiBaseUrl } from '../services/api-origin';
export function HealthCheck() {
  const {data, isPending, error, refetch} = useQuery({queryKey:['health'], queryFn: async () => {
    const response = await fetch(`${currentApiBaseUrl()}/health/ready`, {credentials:'include',cache:'no-store'});
    if (!response.ok) throw new Error('Backend hoặc database chưa sẵn sàng');
    return response.json() as Promise<{status:string; database:string}>;
  }, retry: false});
  return <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6" aria-live="polite">
    <h2 className="text-lg font-semibold">Kết nối FE → NestJS → PostgreSQL</h2>
    <p className="mt-3">{isPending ? 'Đang kiểm tra…' : error ? 'Chưa kết nối được. Hãy khởi động database và backend.' : `API: ${data?.status} · Database: ${data?.database}`}</p>
    <button className="mt-5 rounded-xl bg-[#1033ff] px-5 py-3 font-semibold text-white" onClick={()=>void refetch()}>Kiểm tra lại</button>
  </section>;
}

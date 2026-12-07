'use client';
import Link from 'next/link';
import { useMutation,useQuery,useQueryClient } from '@tanstack/react-query';
import { useState,type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { TripInput,TripView } from '@tourpay/shared-types';
import { formatMoney } from '@tourpay/validators';
import { tripsApi } from '../../services/trips-api';
import { useAuth } from '../auth/auth-provider';
import {FundPanel} from '../funds/fund-panel';
import {UiIcon} from '../presentation/ui-icon';
const states={DRAFT:'Bản nháp',ACTIVE:'Đang diễn ra',SETTLING:'Đang quyết toán',CLOSED:'Đã kết thúc'};
const errorText=(error:unknown)=>error instanceof Error?error.message:'Không tải được dữ liệu. Hãy thử lại.';
export function SignInRequired(){return <section className="trip-stack"><div className="wallet-page-heading"><h1>Đăng nhập TourPay</h1><p>Kết nối và đăng nhập bằng ví để xem chuyến đi của bạn.</p></div><Link href="/" className="tp-button primary">Kết nối và đăng nhập bằng ví</Link></section>;}
export function TripsList(){
  const auth=useAuth();
  const trips=useQuery({queryKey:['trips',auth.session?.userId],queryFn:tripsApi.list,enabled:!!auth.session,retry:false});
  if(!auth.session)return <SignInRequired/>;
  return <section className="trip-stack trips-overview"><div className="trips-title-row"><div className="wallet-page-heading"><h1>Chuyến đi</h1><p>Quản lý các chuyến đi và quỹ chung.</p></div><Link href="/trips/new" className="tp-button primary create-trip-link"><UiIcon name="plus"/>Tạo chuyến đi</Link></div>
    {trips.isPending?<p>Đang đọc chuyến đi…</p>:trips.error?<p role="alert" className="tp-error">{errorText(trips.error)}</p>:!trips.data?.length?<div className="wallet-information-card wallet-notice empty-trips"><UiIcon name="trip"/><h3>Chưa có chuyến đi</h3><p>Tạo chuyến đi mới hoặc chờ trưởng nhóm mời ví của bạn.</p></div>:<div className="trip-grid">{trips.data.map(trip=><article className="trip-summary" key={trip.id}><Link className="trip-summary-main" href={`/trips/${trip.id}`}><span className="trip-art"><UiIcon name="mountain"/></span><div className="trip-summary-copy"><h2>{trip.name}</h2><p>{trip.destination??'Chưa thêm điểm đến'}</p>{trip.startDate&&<p className="trip-dates">{trip.startDate} – {trip.endDate}</p>}<span className={`trip-state trip-state-${trip.state.toLowerCase()}`}>{states[trip.state]}</span></div></Link><div className="trip-summary-footer"><span><UiIcon name="people"/>{trip.members.length} thành viên</span><Link href={`/trips/${trip.id}`} className="text-link">Quỹ và thành viên<UiIcon name="arrow"/></Link></div><p className="trip-fund-state">{trip.fundId?'Đã tạo quỹ trên Stellar':'Chưa tạo quỹ trên Stellar'}</p></article>)}</div>}
    <button className="text-link" disabled={trips.isFetching} onClick={()=>void trips.refetch()}>Làm mới danh sách</button>
  </section>;
}
export function TripForm({initial,onSaved,onCancel}:{initial?:TripView;onSaved:(trip:TripView)=>void;onCancel?:()=>void}){
  const [input,setInput]=useState<TripInput>({name:initial?.name??'',description:initial?.description??'',destination:initial?.destination??'',startDate:initial?.startDate??'',endDate:initial?.endDate??'',suggestedContribution:initial?.suggestedContributionAtomic?formatMoney(initial.suggestedContributionAtomic):'100.00'});
  const save=useMutation({mutationFn:()=>initial?tripsApi.update(initial.id,input):tripsApi.create(input),onSuccess:onSaved});
  const field=(key:keyof TripInput)=>(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>setInput({...input,[key]:e.target.value});
  async function submit(e:FormEvent){e.preventDefault();try{await save.mutateAsync();}catch{/* Render the mutation error below. */}}
  return <form className="trip-stack trip-form" onSubmit={e=>void submit(e)}>
    <label className="trip-field">Tên chuyến đi<input value={input.name} onChange={field('name')} required minLength={3} maxLength={80} placeholder="Bangkok cùng hội bạn"/></label>
    <label className="trip-field">Điểm đến<input value={input.destination} onChange={field('destination')} maxLength={120} placeholder="Bangkok, Thái Lan"/></label>
    <div className="trip-date-fields"><label className="trip-field">Ngày đi<input type="date" value={input.startDate} onChange={field('startDate')} required={!!input.endDate}/></label><label className="trip-field">Ngày về<input type="date" value={input.endDate} onChange={field('endDate')} min={input.startDate} required={!!input.startDate}/></label></div>
    <label className="trip-field">Mức góp dự kiến / người<input inputMode="decimal" value={input.suggestedContribution} onChange={field('suggestedContribution')} placeholder="100.00"/><small>USDC (quỹ mới) · Mỗi thành viên có thể góp khác nhau.</small></label>
    <label className="trip-field">Mô tả<textarea value={input.description} onChange={field('description')} maxLength={1000} rows={2} placeholder="Kế hoạch cho chuyến đi…"/></label>
    <div className="wallet-information-card wallet-notice"><h3>Nguyên tắc của quỹ</h3><p>Quỹ cần 3–10 thành viên xác nhận tham gia trước khi kích hoạt. Danh sách sẽ được khóa trước khi góp tiền.</p></div>
    {save.error&&<p role="alert" className="tp-error">{errorText(save.error)}</p>}
    <button className="tp-button primary" disabled={save.isPending} type="submit">{save.isPending?'Đang lưu…':initial?'Lưu thay đổi':'Tạo chuyến đi'}</button><Link className="tp-button secondary" href={initial?`/trips/${initial.id}`:'/trips'} onClick={e=>{if(save.isPending){e.preventDefault();return;}if(onCancel){e.preventDefault();onCancel();}}}>Hủy</Link>
  </form>;
}
export function NewTrip(){
  const auth=useAuth(),router=useRouter(),client=useQueryClient();
  if(!auth.session)return <SignInRequired/>;
  return <section className="trip-stack"><div className="wallet-page-heading"><h1>Tạo chuyến đi</h1><p>Chuẩn bị một quỹ chung cho hành trình của bạn.</p></div><TripForm onSaved={trip=>{void client.invalidateQueries({queryKey:['trips']});router.push(`/trips/${trip.id}`);}}/></section>;
}
export function TripDetail({id}:{id:string}){
  const auth=useAuth(),client=useQueryClient(),[editing,setEditing]=useState(false);
  const query=useQuery({queryKey:['trip',id,auth.session?.userId],queryFn:()=>tripsApi.get(id),enabled:!!auth.session,retry:false});
  if(!auth.session)return <SignInRequired/>;
  if(query.isPending)return <p>Đang đọc chuyến đi…</p>;
  if(query.error||!query.data)return <p role="alert" className="tp-error">{errorText(query.error)}</p>;
  const trip=query.data;
  if(editing)return <section className="trip-stack"><div className="wallet-page-heading"><h1>Chỉnh sửa chuyến đi</h1></div><TripForm initial={trip} onCancel={()=>setEditing(false)} onSaved={()=>{setEditing(false);void query.refetch();void client.invalidateQueries({queryKey:['trips']});}}/></section>;
  return <section className="trip-stack"><div className="wallet-page-heading"><h1>Tổng quan chuyến đi</h1><p>{trip.destination??'Hành trình của bạn'}{trip.startDate?` · ${trip.startDate} – ${trip.endDate}`:''}</p></div><div className="wallet-hero"><p>{states[trip.state].toUpperCase()}</p><h2>{trip.name}</h2><p>{trip.description??'Một chuyến đi. Một quỹ chung.'}</p></div>
    <div className="wallet-information-card"><h3>Thành viên · {trip.members.length}</h3><ul className="trip-members">{trip.members.map(m=><li key={m.address}><strong>{m.displayName??`${m.address.slice(0,6)}…${m.address.slice(-4)}`}</strong><span>{m.role==='OWNER'?'Trưởng nhóm':'Thành viên'} · {m.accepted?'Đã xác nhận':'Chờ xác nhận trên Stellar'}</span><details><summary>Địa chỉ ví</summary><p className="public-address">{m.address}</p></details></li>)}</ul></div>
    <FundPanel trip={trip}/>
    {trip.ownerAddress===auth.session.address&&<button className="tp-button secondary" onClick={()=>setEditing(true)}>Chỉnh sửa chuyến đi</button>}
    <button className="text-link" disabled={query.isFetching} onClick={()=>void query.refetch()}>Làm mới chuyến đi</button>
  </section>;
}

'use client';
import type {DirectRequestInput,RequestView} from '@tourpay/shared-types';
import {useState,type FormEvent} from 'react';
import {parseMoney,splitEven,validateAllocations} from '@tourpay/validators';
import type {Allocation} from '@tourpay/shared-types';
import {displayFundAmount} from '../funds/fund-panel';
export function RequestForm({members,initial,onReview,onCancel,fixedRecipient,fixedAmount,recipientHint,defaultAmount='120.00',assetCode='USDC'}:{members:string[];initial?:RequestView;onReview:(input:DirectRequestInput)=>void;onCancel:()=>void;fixedRecipient?:string;fixedAmount?:string;recipientHint?:string;defaultAmount?:string;assetCode?:import('@tourpay/shared-types').AssetCode}){
  const [recipient,setRecipient]=useState(initial?.input.recipient??fixedRecipient??''),[amount,setAmount]=useState(initial?displayFundAmount(initial.input.amountAtomic):defaultAmount),[memo,setMemo]=useState(initial?.input.memo??'');
  const [mode,setMode]=useState<'EVEN'|'CUSTOM'>(initial?'CUSTOM':'EVEN'),[selected,setSelected]=useState(initial?initial.input.allocations.map(a=>a.memberAddress):members),[parts,setParts]=useState<Record<string,string>>(()=>Object.fromEntries(members.map(a=>[a,displayFundAmount(initial?.input.allocations.find(p=>p.memberAddress===a)?.amountAtomic??'0')]))),[error,setError]=useState<string|null>(null);
  function submit(e:FormEvent){e.preventDefault();setError(null);try{
    const payee=(fixedRecipient??recipient).trim();if(!/^G[A-Z2-7]{55}$/.test(payee))throw new Error('Nhập địa chỉ ví người nhận hợp lệ');
    const amountAtomic=parseMoney(fixedAmount??amount);if(BigInt(amountAtomic)<=0n)throw new Error('Số tiền phải lớn hơn 0');
    if(new TextEncoder().encode(memo).length>280)throw new Error('Phần mô tả quá dài. Hãy rút gọn');
    const participants=members.filter(a=>selected.includes(a)),allocations=mode==='EVEN'?splitEven(amountAtomic,participants):participants.map(memberAddress=>({memberAddress,amountAtomic:parseMoney(parts[memberAddress]??'0')}));
    validateAllocations(amountAtomic,allocations as Allocation[],members);onReview({recipient:payee,amountAtomic,allocations,memo:memo.trim()});
  }catch(e){setError(e instanceof Error?e.message:'Phần chia chưa hợp lệ');}}
  return <form className="trip-stack trip-form" onSubmit={submit}>
    <label className="trip-field">Mô tả khoản chi<input value={memo} onChange={e=>setMemo(e.target.value)} maxLength={280} placeholder="Khách sạn, ăn uống, di chuyển…"/></label>
    <label className="trip-field">Người nhận<input aria-label="Người nhận" value={fixedRecipient??recipient} readOnly={!!fixedRecipient} onChange={e=>setRecipient(e.target.value)} required pattern="G[A-Z2-7]{55}" maxLength={56} placeholder="G…" spellCheck={false}/>{fixedRecipient&&<small>{recipientHint??'Tiền hoàn về đúng ví của người đã ứng.'}</small>}</label>
    <label className="trip-field">Số tiền · {assetCode}<input aria-label={`Số tiền · ${assetCode}`} inputMode="decimal" value={fixedAmount??amount} readOnly={!!fixedAmount} onChange={e=>setAmount(e.target.value)} required/></label>
    <fieldset className="wallet-information-card split-options"><legend>Cách chia chi phí</legend><label><input type="radio" name="split-mode" checked={mode==='EVEN'} onChange={()=>setMode('EVEN')}/> Chia đều</label><label><input type="radio" name="split-mode" checked={mode==='CUSTOM'} onChange={()=>setMode('CUSTOM')}/> Nhập phần riêng</label></fieldset>
    <div className="wallet-information-card"><h3>Người chịu chi phí</h3><ul className="request-participants">{members.map(a=><li key={a}><label><input type="checkbox" checked={selected.includes(a)} onChange={e=>setSelected(e.target.checked?[...selected,a]:selected.filter(p=>p!==a))}/><span>{a.slice(0,6)}…{a.slice(-4)}</span></label>{mode==='CUSTOM'&&selected.includes(a)&&<input aria-label={`Phần chi ${a}`} inputMode="decimal" value={parts[a]??'0.00'} onChange={e=>setParts({...parts,[a]:e.target.value})}/>}</li>)}</ul></div>
    {initial&&<div className="wallet-information-card wallet-notice"><p>Sửa nội dung sẽ hủy các lượt duyệt cũ và giải phóng tiền đã giữ. Nhóm cần duyệt lại phiên bản mới.</p></div>}
    {error&&<p className="tp-error" role="alert">{error}</p>}
    <button className="tp-button primary" type="submit">Xem lại yêu cầu</button><button className="tp-button secondary" type="button" onClick={onCancel}>Hủy chỉnh sửa</button>
  </form>;
}

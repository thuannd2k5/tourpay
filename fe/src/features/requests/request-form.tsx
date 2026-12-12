'use client';
import type {DirectRequestInput,RequestView,Currency,FiatCurrency,FxQuoteView} from '@tourpay/shared-types';
import {useState,useEffect,useRef,type FormEvent} from 'react';
import {parseMoney,parseLocalMoney,formatLocalMoney,splitEven,validateAllocations} from '@tourpay/validators';
import type {Allocation} from '@tourpay/shared-types';
import {CurrencyAmountField} from '../fx/currency-amount-field';
import {requestMemo} from '../fx/fx-review';
import {displayFundAmount} from '../funds/fund-panel';
export function RequestForm({members,initial,draft,draftMode,onDraftMode,hideFixedDetails=false,onReview,onCancel,fixedRecipient,fixedAmount,recipientHint,defaultAmount='120.00',assetCode='USDC',currencies=[],onQuote,reviewSignal=false}:{members:string[];initial?:RequestView;draft?:DirectRequestInput;draftMode?:'EVEN'|'CUSTOM';onDraftMode?:(mode:'EVEN'|'CUSTOM')=>void;hideFixedDetails?:boolean;onReview:(input:DirectRequestInput,quote?:FxQuoteView,signal?:AbortSignal)=>void|Promise<void>;onCancel:()=>void;fixedRecipient?:string;fixedAmount?:string;recipientHint?:string;defaultAmount?:string;assetCode?:import('@tourpay/shared-types').AssetCode;currencies?:FiatCurrency[];reviewSignal?:boolean;onQuote?:(currency:FiatCurrency,minor:string,signal:AbortSignal)=>Promise<FxQuoteView>}){
  const original=initial?.input??draft;
  const initialFx=!fixedAmount&&initial?.fx?.status==='VERIFIED'?initial.fx.snapshot:undefined;
  const [recipient,setRecipient]=useState(original?.recipient??fixedRecipient??''),[amount,setAmount]=useState(initialFx?formatLocalMoney(initialFx.localMinor,initialFx.currency):original?displayFundAmount(original.amountAtomic):defaultAmount),[memo,setMemo]=useState(requestMemo(original?.memo??''));
  const [mode,setMode]=useState<'EVEN'|'CUSTOM'>(draftMode??(original?'CUSTOM':'EVEN')),[selected,setSelected]=useState(original?original.allocations.map(a=>a.memberAddress):members),[parts,setParts]=useState<Record<string,string>>(()=>Object.fromEntries(members.map(a=>[a,displayFundAmount(original?.allocations.find(p=>p.memberAddress===a)?.amountAtomic??'0')]))),[error,setError]=useState<string|null>(null);
  const [currency,setCurrency]=useState<Currency>(initialFx?.currency??'USDC'),[busy,setBusy]=useState(false),revision=useRef(0),request=useRef<AbortController|null>(null);
  const change=()=>{revision.current++;request.current?.abort();setError(null);};
  useEffect(()=>()=>{revision.current++;request.current?.abort();},[]);
  async function submit(e:FormEvent){e.preventDefault();if(busy)return;setError(null);const current=revision.current,controller=new AbortController();request.current=controller;setBusy(true);try{
    const payee=(fixedRecipient??recipient).trim();if(!/^G[A-Z2-7]{55}$/.test(payee))throw new Error('Nhập địa chỉ ví người nhận hợp lệ');
    let quote:FxQuoteView|undefined;
    if(currency!=='USDC'){if(!onQuote||!currencies.includes(currency))throw Error('Chưa đọc được báo giá cho loại tiền này');quote=await onQuote(currency,parseLocalMoney(amount,currency),controller.signal);controller.signal.throwIfAborted();if(current!==revision.current)return;}
    const amountAtomic=quote?.usdcAtomic??parseMoney(fixedAmount??amount);if(BigInt(amountAtomic)<=0n)throw new Error('Số tiền phải lớn hơn 0');
    if(new TextEncoder().encode(memo).length>(quote?209:280))throw new Error('Phần mô tả quá dài. Hãy rút gọn');
    const participants=members.filter(a=>selected.includes(a)),allocations=mode==='EVEN'?splitEven(amountAtomic,participants):participants.map(memberAddress=>({memberAddress,amountAtomic:parseMoney(parts[memberAddress]??'0')}));
    validateAllocations(amountAtomic,allocations as Allocation[],members);const input={recipient:payee,amountAtomic,allocations,memo:memo.trim()};onDraftMode?.(mode);if(quote||reviewSignal)await onReview(input,quote,controller.signal);else await onReview(input);
  }catch(e){if(current===revision.current&&!controller.signal.aborted)setError(e instanceof Error?e.message:'Phần chia chưa hợp lệ');}finally{setBusy(false);}}
  return <form className="trip-stack trip-form" onSubmit={e=>void submit(e)} onChange={change}>
    <label className="trip-field">Mô tả khoản chi<input value={memo} onChange={e=>setMemo(e.target.value)} maxLength={280} placeholder="Khách sạn, ăn uống, di chuyển…"/></label>
    {!hideFixedDetails&&<><label className="trip-field">Người nhận<input aria-label="Người nhận" value={fixedRecipient??recipient} readOnly={!!fixedRecipient} onChange={e=>setRecipient(e.target.value)} required pattern="G[A-Z2-7]{55}" maxLength={56} placeholder="G…" spellCheck={false}/>{fixedRecipient&&<small>{recipientHint??'Tiền hoàn về đúng ví của người đã ứng.'}</small>}</label>
    {assetCode==='USDC'?<CurrencyAmountField currency={currency} amount={fixedAmount??amount} currencies={onQuote?currencies:[]} onCurrency={c=>{change();setCurrency(c);}} onAmount={setAmount} readOnly={!!fixedAmount}/>:<label className="trip-field">Số tiền · {assetCode}<input aria-label={`Số tiền · ${assetCode}`} inputMode="decimal" value={fixedAmount??amount} readOnly={!!fixedAmount} onChange={e=>setAmount(e.target.value)} required/></label>}
    </>}
    {currency!=='USDC'&&<p className="support-text">Phần riêng nhập bằng USDC thanh toán. Bạn sẽ xem lại cả tiền gốc và số USDC trước khi ký.</p>}
    <fieldset className="wallet-information-card split-options"><legend>Cách chia chi phí</legend><label><input type="radio" name="split-mode" checked={mode==='EVEN'} onChange={()=>setMode('EVEN')}/> Chia đều</label><label><input type="radio" name="split-mode" checked={mode==='CUSTOM'} onChange={()=>setMode('CUSTOM')}/> Nhập phần riêng</label></fieldset>
    <div className="wallet-information-card"><h3>Người chịu chi phí</h3><ul className="request-participants">{members.map(a=><li key={a}><label><input type="checkbox" checked={selected.includes(a)} onChange={e=>setSelected(e.target.checked?[...selected,a]:selected.filter(p=>p!==a))}/><span>{a.slice(0,6)}…{a.slice(-4)}</span></label>{mode==='CUSTOM'&&selected.includes(a)&&<input aria-label={`Phần chi ${a}`} inputMode="decimal" value={parts[a]??'0.00'} onChange={e=>setParts({...parts,[a]:e.target.value})}/>}</li>)}</ul></div>
    {initial&&<div className="wallet-information-card wallet-notice"><p>Sửa nội dung sẽ hủy các lượt duyệt cũ và giải phóng tiền đã giữ. Nhóm cần duyệt lại phiên bản mới.</p></div>}
    {error&&<p className="tp-error" role="alert">{error}</p>}
    <button className="tp-button primary" type="submit" disabled={busy}>{busy?'Đang xác minh báo giá…':'Xem lại yêu cầu'}</button><button className="tp-button secondary" type="button" onClick={onCancel}>Hủy chỉnh sửa</button>
  </form>;
}

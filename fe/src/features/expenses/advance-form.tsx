'use client';
import type {DirectRequestInput,ReceiptView} from '@tourpay/shared-types';
import {useEffect,useRef,useState} from 'react';
import {useAuth} from '../auth/auth-provider';
import {limitPrivateOperation} from '../../services/private-operation';
import {uploadReceipt} from '../../services/expenses-api';
import {RequestForm} from '../requests/request-form';
export function AdvanceForm({tripId,address,members,onReview,onCancel,currencies,onQuote,assetCode='USDC'}:{tripId:string;address:string;members:string[];assetCode?:import('@tourpay/shared-types').AssetCode;currencies?:import('@tourpay/shared-types').FiatCurrency[];onQuote?:(currency:import('@tourpay/shared-types').FiatCurrency,minor:string,signal:AbortSignal)=>Promise<import('@tourpay/shared-types').FxQuoteView>;onReview:(value:{input:DirectRequestInput;receipt:ReceiptView;quote?:import('@tourpay/shared-types').FxQuoteView},signal?:AbortSignal)=>void|Promise<void>;onCancel:()=>void}){
 const auth=useAuth(),abort=useRef<AbortController|null>(null);
 const [receipt,setReceipt]=useState<ReceiptView|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),revision=useRef(0);
 useEffect(()=>()=>{revision.current++;abort.current?.abort();},[]);
 async function select(file?:File){abort.current?.abort();abort.current=new AbortController();const attempt=++revision.current;setReceipt(null);setError(null);if(!file){setBusy(false);return;}setBusy(true);try{const result=await uploadReceipt(tripId,file,limitPrivateOperation(auth.operation(),abort.current.signal));if(attempt===revision.current)setReceipt(result);}catch(e){if(attempt===revision.current)setError(e instanceof Error?e.message:'Không tải được tệp');}finally{if(attempt===revision.current)setBusy(false);}}
 async function review(input:DirectRequestInput,quote?:import('@tourpay/shared-types').FxQuoteView,signal?:AbortSignal){if(!receipt||busy){setError('Tải và xác minh hóa đơn trước khi xem lại khoản ứng');return;}setError(null);if(quote)await onReview({input,receipt,quote},signal);else await onReview({input,receipt});}
 return <div className="trip-stack"><div className="wallet-information-card trip-stack"><h2>Hóa đơn của khoản đã ứng</h2><p>Đính kèm chứng từ để các thành viên kiểm tra trước khi duyệt.</p><label className="trip-field">Hóa đơn JPEG, PNG hoặc PDF<input aria-label="Hóa đơn JPEG, PNG hoặc PDF" type="file" accept="image/jpeg,image/png,application/pdf" onChange={e=>void select(e.target.files?.[0])}/><small>Tối đa 10 MB · Chỉ thành viên đã xác nhận của chuyến đi được xem.</small></label>{busy&&<p role="status">Đang tải và xác minh hóa đơn…</p>}{receipt&&<p className="success-text">Đã xác minh · {receipt.fileName}</p>}{error&&<p className="tp-error" role="alert">{error}</p>}</div><RequestForm key={receipt?.id??'no-receipt'} currencies={currencies} onQuote={onQuote} assetCode={assetCode} members={members} fixedRecipient={address} defaultAmount="40.00" onReview={review} onCancel={onCancel}/></div>;
}

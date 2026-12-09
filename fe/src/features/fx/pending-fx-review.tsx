'use client';
import {useQuery} from '@tanstack/react-query';
import type {ChainAction} from '@tourpay/shared-types';
import {readFxBinding} from '../../services/fx-api';
import {FxReview} from './fx-review';
function canonical(value:unknown):string{if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).filter(k=>(value as Record<string,unknown>)[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical((value as Record<string,unknown>)[k])).join(',')+'}';return JSON.stringify(value);}
export function usePendingFxReview(address:string,bindingId:string|null|undefined,action:ChainAction|null|undefined){
 const query=useQuery({queryKey:['fx-binding',address,bindingId],queryFn:({signal})=>readFxBinding(address,bindingId!,signal),enabled:!!bindingId,retry:false});
 const matches=!!query.data&&!!action&&canonical(query.data.boundAction)===canonical(action);
 return {ready:!bindingId||matches,data:matches?query.data:undefined,error:query.isError||!!query.data&&!matches};
}
export function PendingFxReview({address,bindingId,action}:{address:string;bindingId?:string|null;action:ChainAction}){
 const review=usePendingFxReview(address,bindingId,action);
 if(!bindingId)return null;
 if(review.data)return <FxReview snapshot={review.data.snapshot} allocations={'request'in action.input?action.input.request.allocations:undefined}/>;
 return <p className="support-text">{review.error?'Chưa đối chiếu được bản xem lại của lượt ký. Chưa thể ký tiếp; vẫn có thể kiểm tra trạng thái hoặc bỏ lượt chưa gửi.':'Đang đọc bản xem lại đã lưu của lượt ký…'}</p>;
}

import type {RequestView} from '@tourpay/shared-types';
import {validOrderId} from '@tourpay/validators';
import {StrKey} from '@stellar/stellar-sdk';
export function decodeRequest(value:unknown,fundId:string,asset:string,members:string[],version=3):RequestView {
  const fail=()=>{throw new Error('Invalid on-chain request');};
  if(!value||typeof value!=='object')return fail();
  const r=value as Record<string,unknown>,u64=(v:unknown):v is bigint=>typeof v==='bigint'&&v>=0n&&v<=18446744073709551615n;
  const money=(v:unknown):v is bigint=>typeof v==='bigint'&&v>=0n&&v<=(1n<<127n)-1n&&v%100000n===0n;
  const states:Record<string,RequestView['state']>={Pending:'PENDING',Approved:'APPROVED',Paid:'PAID',Rejected:'REJECTED',Cancelled:'CANCELLED',Expired:'EXPIRED'};
  const state=Array.isArray(r.state)&&r.state.length===1?states[r.state[0]]:undefined;
  if(!state||!u64(r.id)||r.fund_id!==BigInt(fundId)||typeof r.creator!=='string'||!members.includes(r.creator)||r.token!==asset||!Number.isInteger(r.version)||Number(r.version)<1||Number(r.version)>4294967295||!u64(r.created_at)||!u64(r.expires_at)||(version>=5&&r.order_merchant!=null?(r.expires_at<=r.created_at||r.expires_at-r.created_at>900n):r.expires_at-r.created_at!==86400n))return fail();
  if(!Array.isArray(r.approvals)||r.approvals.length>2||new Set(r.approvals).size!==r.approvals.length||r.approvals.some(a=>typeof a!=='string'||!members.includes(a)||a===r.creator))return fail();
  if((state==='PENDING'&&r.approvals.length>1)||(['APPROVED','PAID'].includes(state)&&r.approvals.length!==2))return fail();
  if(!r.input||typeof r.input!=='object')return fail();const i=r.input as Record<string,unknown>;
  if(typeof i.recipient!=='string'||(!StrKey.isValidEd25519PublicKey(i.recipient)&&!StrKey.isValidContract(i.recipient))||!money(i.amount)||i.amount===0n||typeof i.memo!=='string'||new TextEncoder().encode(i.memo).length>280||!Array.isArray(i.allocations)||!i.allocations.length||i.allocations.length>members.length)return fail();
  const seen=new Set<string>();let sum=0n;
  const allocations=i.allocations.map(a=>{if(!a||typeof a.member!=='string'||!members.includes(a.member)||seen.has(a.member)||!money(a.amount))return fail();seen.add(a.member);sum+=a.amount;return {memberAddress:a.member,amountAtomic:a.amount.toString()};});
  if(sum!==i.amount)return fail();
  const advance=version>=4?r.advance_id:null,booked=version>=4?r.advance_booked:false;
  if(version>=4&&((advance!==null&&!u64(advance))||typeof booked!=='boolean'||(advance===null&&booked)||(advance!==null&&(i.recipient!==r.creator||(['APPROVED','PAID'].includes(state)&&!booked)))))return fail();
  const qr=version>=5&&r.order_merchant!=null;if(version>=5&&((qr&&(typeof r.order_merchant!=='string'||(!StrKey.isValidEd25519PublicKey(r.order_merchant)&&!StrKey.isValidContract(r.order_merchant))||!validOrderId(r.order_id)||i.recipient!==r.order_merchant||advance!==null))||(!qr&&r.order_id!=null)))return fail();
  if(state==='PAID'){if(!u64(r.paid_at)||r.paid_at<r.created_at||r.paid_at>=r.expires_at||r.expense_id!==(advance??r.id))return fail();}else if(r.paid_at!==null||r.expense_id!==null)return fail();
  if(state==='REJECTED'?(typeof r.reason!=='string'||!r.reason||new TextEncoder().encode(r.reason).length>280):r.reason!==null)return fail();
  return {...(version>=4?{...(qr?{orderRef:{merchantAddress:r.order_merchant as string,orderId:r.order_id as string}}:{}),kind:qr?'QR' as const:advance===null?'DIRECT' as const:'REIMBURSEMENT' as const,advanceExpenseId:typeof advance==='bigint'?advance.toString():null,advanceBooked:booked as boolean}:{}),id:r.id.toString(),fundId,creatorAddress:r.creator,token:asset,version:Number(r.version),state,input:{recipient:i.recipient,amountAtomic:i.amount.toString(),allocations,memo:i.memo},approvalAddresses:r.approvals as string[],createdAt:r.created_at.toString(),expiresAt:r.expires_at.toString(),paidAt:typeof r.paid_at==='bigint'?r.paid_at.toString():null,reason:typeof r.reason==='string'?r.reason:null,expenseId:typeof r.expense_id==='bigint'?r.expense_id.toString():null};
}

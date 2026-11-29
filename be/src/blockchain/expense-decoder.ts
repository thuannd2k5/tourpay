import {validateAllocations} from '@tourpay/validators';
import {validateDirectRequest} from './transaction-validation';
import type {AdvanceExpenseView,Allocation} from '@tourpay/shared-types';
export function decodeExpense(value:unknown,fundId:string,members:string[]):AdvanceExpenseView{
 const fail=()=>{throw new Error('Invalid on-chain advance expense');};
 if(!value||typeof value!=='object')return fail();const e=value as Record<string,unknown>,u64=(n:unknown):n is bigint=>typeof n==='bigint'&&n>=0n&&n<=18446744073709551615n;
 if(!u64(e.id)||e.fund_id!==BigInt(fundId)||!u64(e.request_id)||typeof e.claimant!=='string'||!members.includes(e.claimant)||typeof e.booked!=='boolean'||!(e.proof_hash instanceof Uint8Array)||e.proof_hash.length!==32||e.proof_hash.every(b=>b===0)||(e.paid_at!==null&&(!u64(e.paid_at)||!e.booked))||!e.input||typeof e.input!=='object')return fail();
 const i=e.input as Record<string,unknown>;
 if(i.recipient!==e.claimant||typeof i.amount!=='bigint'||!Array.isArray(i.allocations)||i.allocations.some(a=>!a||typeof a.member!=='string'||typeof a.amount!=='bigint'))return fail();
 const input=validateDirectRequest({recipient:i.recipient,amountAtomic:i.amount.toString(),memo:i.memo,allocations:i.allocations.map(a=>({memberAddress:a.member,amountAtomic:a.amount.toString()}))});validateAllocations(input.amountAtomic,input.allocations as Allocation[],members);
 return {id:e.id.toString(),fundId,claimantAddress:e.claimant,input,proofHash:Buffer.from(e.proof_hash).toString('hex'),booked:e.booked,paidAt:typeof e.paid_at==='bigint'?e.paid_at.toString():null,requestId:e.request_id.toString()};
}

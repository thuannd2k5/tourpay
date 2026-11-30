import {Contract,nativeToScVal} from '@stellar/stellar-sdk';
import type {DirectRequestInput,RequestAction} from '@tourpay/shared-types';
export function requestInputScVal(input:DirectRequestInput){
  const struct=(value:Record<string,ReturnType<typeof nativeToScVal>>)=>nativeToScVal(value,{type:Object.fromEntries(Object.keys(value).map(key=>[key,['symbol',null]]))});
  return struct({recipient:nativeToScVal(input.recipient,{type:'address'}),amount:nativeToScVal(BigInt(input.amountAtomic),{type:'i128'}),memo:nativeToScVal(input.memo),allocations:nativeToScVal(input.allocations.map(a=>struct({member:nativeToScVal(a.memberAddress,{type:'address'}),amount:nativeToScVal(BigInt(a.amountAtomic),{type:'i128'})})))});
}
export function requestCall(actor:string,action:RequestAction){
  const methods={CREATE_QR_REQUEST:'create_qr_request',CREATE_REIMBURSEMENT_REQUEST:'create_reimbursement_request',CREATE_REQUEST:'create_request',REVISE_REQUEST:'revise_request',APPROVE_REQUEST:'approve_request',REJECT_REQUEST:'reject_request',CANCEL_REQUEST:'cancel_request',EXPIRE_REQUEST:'expire_request',EXECUTE_REQUEST:'execute_request'};
  const input=action.input,args=[nativeToScVal(actor,{type:'address'}),nativeToScVal(BigInt(input.fundId),{type:'u64'}),nativeToScVal(BigInt(input.requestId),{type:'u64'})];
  if('expectedVersion' in input)args.push(nativeToScVal(input.expectedVersion,{type:'u32'}));
  if('expenseId' in input)args.push(nativeToScVal(BigInt(input.expenseId),{type:'u64'}),nativeToScVal(Buffer.from(input.proofHash,'hex')));
  if('orderRef' in input)args.push(nativeToScVal(input.orderRef.merchantAddress,{type:'address'}),nativeToScVal(input.orderRef.orderId));
  if('request' in input)args.push(requestInputScVal(input.request));if('reason' in input)args.push(nativeToScVal(input.reason));
  return new Contract(input.contractId).call(methods[action.action],...args);
}

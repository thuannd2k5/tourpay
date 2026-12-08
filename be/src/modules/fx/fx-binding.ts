import {createHash} from 'node:crypto';
import type {ChainAction,FxScope,FxSnapshot} from '@tourpay/shared-types';
import {quoteSpend} from '@tourpay/validators';
import {validateAction} from '../../blockchain/transaction-validation';
export function canonicalJson(value:unknown):string{
 if(value===null||typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
 if(typeof value==='number'&&Number.isSafeInteger(value))return String(value);
 if(Array.isArray(value))return '['+value.map(canonicalJson).join(',')+']';
 if(value&&typeof value==='object'&&Object.getPrototypeOf(value)===Object.prototype)return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonicalJson((value as Record<string,unknown>)[k])).join(',')+'}';
 throw Error('Noncanonical FX content');
}
export const fxDigest=(value:unknown)=>createHash('sha256').update(canonicalJson(value)).digest('hex');
export const fxMarker=(memo:string):string|null=>/\n\[FX1:([a-f0-9]{64})\]$/.exec(memo)?.[1]??null;
export const hasFxMarker=(memo:string)=>/\[FX1:/i.test(memo);
export function bindFxContent(owner:string,scope:FxScope,snapshot:FxSnapshot,raw:ChainAction){
 const action=validateAction(owner,raw),computed=quoteSpend(snapshot.currency,snapshot.localMinor,snapshot.policy);
 if(snapshot.purpose!=='SPEND'||scope.network!=='testnet'||computed.usdcAtomic!==snapshot.usdcAtomic||computed.rounding!==snapshot.rounding||!('contractId'in action.input)||scope.contractId!==action.input.contractId)throw Error('FX content mismatch');
 if(scope.kind==='ORDER'){
  if(Object.keys(scope).length!==6||scope.version!==1||action.action!=='CREATE_ORDER'||scope.merchantAddress!==owner||scope.orderId!==action.input.orderId||action.input.amountAtomic!==snapshot.usdcAtomic)throw Error('Order scope mismatch');
 }else{
  if(scope.kind!=='REQUEST'||Object.keys(scope).length!==7||!('request'in action.input)||!('tripId'in action.input)||!['CREATE_REQUEST','CREATE_QR_REQUEST','CREATE_REIMBURSEMENT_REQUEST','REVISE_REQUEST'].includes(action.action)||scope.tripId!==action.input.tripId||scope.fundId!==action.input.fundId||scope.requestId!==action.input.requestId||scope.requestVersion!==('expectedVersion'in action.input?action.input.expectedVersion+1:1)||action.input.request.amountAtomic!==snapshot.usdcAtomic)throw Error('Request scope mismatch');
  if(Buffer.byteLength(action.input.request.memo,'utf8')>209||hasFxMarker(action.input.request.memo))throw Error('FX description must be at most 209 UTF-8 bytes without reserved markers');
 }
 const digest=fxDigest({v:1,owner,scope,snapshot,action});
 const boundAction=structuredClone(action);
 if('request'in boundAction.input)boundAction.input.request.memo+='\n[FX1:'+digest+']';
 return {digest,boundAction,...(scope.kind==='ORDER'?{contractFxHash:digest}:{})};
}

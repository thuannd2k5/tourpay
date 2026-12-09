import type {ChainAction,FiatCurrency,FxBindingView,FxPolicy,FxQuoteView,FxScope} from '@tourpay/shared-types';
import {walletRequest} from './private-request';
import type {PrivateOperation} from './private-operation';
export interface FxPolicyView extends FxPolicy {supportedCurrencies:Array<{code:FiatCurrency;enabled:boolean;minorDecimals:number}>}
export const readFxPolicy=(address:string,signal?:AbortSignal)=>walletRequest<FxPolicyView>(address,'/v1/fx/policy',{signal});
export const readFxBinding=(address:string,id:string,signal?:AbortSignal)=>walletRequest<FxBindingView>(address,'/v1/fx/bindings/'+encodeURIComponent(id),{signal});
async function post<T>(address:string,path:string,body:unknown,operation:PrivateOperation,signal?:AbortSignal){
 const combined=AbortSignal.any([operation.signal,...signal?[signal]:[],AbortSignal.timeout(20000)]);combined.throwIfAborted();await operation.assertCurrent();
 const data=await walletRequest<T>(address,path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:combined});combined.throwIfAborted();await operation.assertCurrent();return data;
}
export const createFxQuote=(address:string,currency:FiatCurrency,localMinor:string,operation:PrivateOperation,signal?:AbortSignal)=>post<FxQuoteView>(address,'/v1/fx/quotes',{clientRequestId:crypto.randomUUID(),purpose:'SPEND',currency,localMinor},operation,signal);
export const createFxBinding=(address:string,quoteId:string,scope:FxScope,action:ChainAction,operation:PrivateOperation,signal?:AbortSignal)=>post<FxBindingView>(address,'/v1/fx/bindings',{quoteId,scope,action},operation,signal);
export const deriveFxBinding=(address:string,source:{orderRef:import('@tourpay/shared-types').OrderRef}|{reimbursement:true},scope:FxScope,action:ChainAction,operation:PrivateOperation,signal?:AbortSignal)=>post<FxBindingView>(address,'/v1/fx/bindings',{source,scope,action},operation,signal);

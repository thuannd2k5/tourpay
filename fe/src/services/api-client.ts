import {assertOnline} from './connectivity';
import type { DemoNetworkView, WalletBalanceView, PreparedTransaction, TransactionView } from '@tourpay/shared-types';
import type { IntentApi } from './transaction-flow';
import { currentApiBaseUrl } from './api-origin';
export class ApiError extends Error {constructor(message:string,readonly status:number,readonly code?:string){super(message);}}
export async function apiRequest<T>(path:string,options?:RequestInit):Promise<T> {
  assertOnline();
  const requestHeaders=new Headers(options?.headers);
  if(typeof window!=='undefined')requestHeaders.set('X-TourPay-Origin',window.location.origin);
  const response=await fetch(`${currentApiBaseUrl()}${path}`,{...options,headers:requestHeaders,credentials:'include',cache:'no-store',signal:options?.signal??AbortSignal.timeout(20000)});
  if(!response.ok) {
    const body=await response.json().catch(()=>null) as {message?:string;code?:string}|null;
    throw new ApiError(body?.message ?? 'Không kết nối được API. Hãy thử kiểm tra lại.',response.status,body?.code);
  }
  return response.json() as Promise<T>;
}
const headers=(token:string)=>({'Content-Type':'application/json','X-Intent-Token':token});
export const intentApi:IntentApi={
  abandon:(id,token)=>apiRequest<TransactionView>(`/v1/transaction-intents/${id}/abandon`,{method:'POST',headers:headers(token)}),
  prepare:(actor,clientRequestId,action,token,fxBindingId)=>apiRequest<PreparedTransaction>('/v1/transaction-intents',{method:'POST',headers:headers(token),body:JSON.stringify({actor,clientRequestId,action,...(fxBindingId?{fxBindingId}:{})})}),
  submit:(id,signedXdr,token)=>apiRequest<TransactionView>(`/v1/transaction-intents/${id}/submit`,{method:'POST',headers:headers(token),body:JSON.stringify({signedXdr})}),
  reconcile:(id,token)=>apiRequest<TransactionView>(`/v1/transactions/${id}`,{headers:headers(token)}),
};
export const readDemoConfig=()=>apiRequest<DemoNetworkView>('/v1/demo/config');
export const readBalances=(address:string)=>apiRequest<WalletBalanceView>(`/v1/wallets/${address}/balances`);

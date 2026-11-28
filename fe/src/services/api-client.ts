import type { DemoNetworkView, WalletBalanceView, PreparedTransaction, TransactionView } from '@tourpay/shared-types';
import type { IntentApi } from './transaction-flow';
import { currentApiBaseUrl } from './api-origin';
export async function apiRequest<T>(path:string,options?:RequestInit):Promise<T> {
  const response=await fetch(`${currentApiBaseUrl()}${path}`,{...options,credentials:'include',cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(!response.ok) {
    const body=await response.json().catch(()=>null) as {message?:string}|null;
    throw new Error(body?.message ?? 'Không kết nối được API. Hãy thử kiểm tra lại.');
  }
  return response.json() as Promise<T>;
}
const headers=(token:string)=>({'Content-Type':'application/json','X-Intent-Token':token});
export const intentApi:IntentApi={
  prepare:(actor,clientRequestId,action,token)=>apiRequest<PreparedTransaction>('/v1/transaction-intents',{method:'POST',headers:headers(token),body:JSON.stringify({actor,clientRequestId,action})}),
  submit:(id,signedXdr,token)=>apiRequest<TransactionView>(`/v1/transaction-intents/${id}/submit`,{method:'POST',headers:headers(token),body:JSON.stringify({signedXdr})}),
  reconcile:(id,token)=>apiRequest<TransactionView>(`/v1/transactions/${id}`,{headers:headers(token)}),
};
export const readDemoConfig=()=>apiRequest<DemoNetworkView>('/v1/demo/config');
export const readBalances=(address:string)=>apiRequest<WalletBalanceView>(`/v1/wallets/${address}/balances`);

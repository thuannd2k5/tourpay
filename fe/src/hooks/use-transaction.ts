'use client';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChainAction } from '@tourpay/shared-types';
import { intentApi } from '../services/api-client';
import { TransactionFlow } from '../services/transaction-flow';
import type { WalletAdapter } from '../services/wallet-adapter';
export function useTransaction(address:string,adapter:WalletAdapter,enabled=true) {
  const [waitingForSignature,setWaitingForSignature]=useState(false);
  const [flow]=useState(()=>{
    const key=`tourpay:testnet:intent:${address}`,legacy=sessionStorage.getItem(key);
    if(!localStorage.getItem(key) && legacy) localStorage.setItem(key,legacy);
    return new TransactionFlow(intentApi,localStorage,address,adapter.contextGuard(address),adapter.reuseSignedXdr!==false);
  });
  useEffect(()=>{const stop=flow.subscribeSignatureWait(setWaitingForSignature);return()=>{stop();flow.cancelSignatureWait();};},[flow]);
  useEffect(()=>{if(!enabled)flow.cancelSignatureWait();},[enabled,flow]);
  const queryClient=useQueryClient();
  const status=useQuery({queryKey:['wallet',address,'transaction'],enabled,queryFn:()=>flow.reconcile(),retry:false,refetchInterval:query=>query.state.data?.status==='PREPARED'?10000:query.state.data && ['SUBMITTED','PENDING','UNKNOWN'].includes(query.state.data.status)?3000:false});
  const execute=useMutation({mutationFn:(action:ChainAction)=>{if(!enabled)throw new Error('Sign in with your wallet first');return flow.run(action,(xdr,network)=>adapter.signTransaction(xdr,network));},onSettled:()=>{if(enabled)void status.refetch();},onSuccess:view=>{queryClient.setQueryData(['wallet',address,'transaction'],view);}});
  useEffect(()=>{if(status.data?.status==='SUCCESS') void queryClient.invalidateQueries({queryKey:['wallet',address,'balances']});},[status.data?.status,status.data?.intentId,address,queryClient]);
  const view=enabled&&status.data?.intentId===flow.currentIntentId()?status.data:undefined;
  return {view,action:enabled?flow.currentAction():null,pendingAction:enabled?flow.pendingAction():null,busy:execute.isPending || status.isFetching,checking:status.isFetching,walletRecovery:adapter.signingRecovery??null,waitingForSignature,cancelSignatureWait:()=>flow.cancelSignatureWait(),execute:execute.mutateAsync,error:enabled?status.error??(view?.status==='SUCCESS'?null:execute.error):null,refresh:()=>enabled?status.refetch():Promise.resolve(null)};
}

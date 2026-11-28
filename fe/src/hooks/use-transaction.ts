'use client';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChainAction } from '@tourpay/shared-types';
import { intentApi } from '../services/api-client';
import { TransactionFlow } from '../services/transaction-flow';
import type { WalletAdapter } from '../services/wallet-adapter';
export function useTransaction(address:string,adapter:WalletAdapter) {
  const [flow]=useState(()=>{
    const key=`tourpay:testnet:intent:${address}`,legacy=sessionStorage.getItem(key);
    if(!localStorage.getItem(key) && legacy) localStorage.setItem(key,legacy);
    return new TransactionFlow(intentApi,localStorage,address,adapter.contextGuard(address),adapter.reuseSignedXdr!==false);
  });
  const queryClient=useQueryClient();
  const status=useQuery({queryKey:['wallet',address,'transaction'],queryFn:()=>flow.reconcile(),retry:false,refetchInterval:query=>query.state.data && ['SUBMITTED','PENDING','UNKNOWN'].includes(query.state.data.status)?3000:false});
  const execute=useMutation({mutationFn:(action:ChainAction)=>flow.run(action,(xdr,network)=>adapter.signTransaction(xdr,network)),onSettled:()=>{void status.refetch();},onSuccess:view=>{queryClient.setQueryData(['wallet',address,'transaction'],view);}});
  useEffect(()=>{if(status.data?.status==='SUCCESS') void queryClient.invalidateQueries({queryKey:['wallet',address,'balances']});},[status.data?.status,status.data?.intentId,address,queryClient]);
  return {view:status.data,pendingAction:flow.pendingAction(),busy:execute.isPending || status.isFetching,execute:execute.mutateAsync,error:execute.error ?? status.error,refresh:status.refetch};
}

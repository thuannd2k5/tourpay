'use client';
import {assertOnline} from '../services/connectivity';
import {useOnline} from '../features/pwa/connectivity-banner';
import { useEffect, useState, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChainAction } from '@tourpay/shared-types';
import { intentApi } from '../services/api-client';
import { TransactionFlow } from '../services/transaction-flow';
import type { WalletAdapter } from '../services/wallet-adapter';
export function useTransaction(address:string,adapter:WalletAdapter,enabled=true) {
  const online=useOnline(),connectivityRevision=useRef(0);
  const [waitingForSignature,setWaitingForSignature]=useState(false);
  const [flow]=useState(()=>{
    const key=`tourpay:testnet:intent:${address}`,legacy=sessionStorage.getItem(key);
    if(!localStorage.getItem(key) && legacy) localStorage.setItem(key,legacy);
    return new TransactionFlow(intentApi,localStorage,address,adapter.contextGuard(address),adapter.reuseSignedXdr!==false);
  });
  useEffect(()=>{const stop=flow.subscribeSignatureWait(setWaitingForSignature);return()=>{stop();flow.cancelSignatureWait();};},[flow]);
  useEffect(()=>{const offline=()=>{connectivityRevision.current++;flow.cancelSignatureWait();};window.addEventListener('offline',offline);return()=>window.removeEventListener('offline',offline);},[flow]);
  useEffect(()=>{if(!enabled)flow.cancelSignatureWait();},[enabled,flow]);
  const queryClient=useQueryClient();
  const status=useQuery({queryKey:['wallet',address,'transaction'],enabled,queryFn:()=>flow.reconcile(),retry:false,refetchInterval:query=>query.state.data?.status==='PREPARED'?10000:query.state.data && ['SUBMITTED','PENDING','UNKNOWN'].includes(query.state.data.status)?3000:false});
  const execute=useMutation({networkMode:'always',mutationFn:({action,fxBindingId}:{action:ChainAction;fxBindingId?:string})=>{if(!enabled)throw new Error('Sign in with your wallet first');assertOnline();const revision=connectivityRevision.current,check=()=>{assertOnline();if(revision!==connectivityRevision.current)throw Error('Kết nối mạng đã thay đổi. Kiểm tra rồi chủ động tiếp tục cùng giao dịch.');};return flow.run(action,async(xdr,network)=>{check();const signed=await adapter.signTransaction(xdr,network);check();return signed;},fxBindingId);},onSettled:()=>{if(enabled)void status.refetch();},onSuccess:view=>{queryClient.setQueryData(['wallet',address,'transaction'],view);}});
  const abandonment=useMutation({mutationFn:()=>{if(!enabled)throw new Error('Sign in with your wallet first');return flow.abandon();},onSuccess:async view=>{execute.reset();await queryClient.cancelQueries({queryKey:['wallet',address,'transaction']});queryClient.setQueryData(['wallet',address,'transaction'],view);},onSettled:()=>{if(enabled)void status.refetch();}});
  useEffect(()=>{if(status.data?.status==='SUCCESS') void queryClient.invalidateQueries({queryKey:['wallet',address,'balances']});},[status.data?.status,status.data?.intentId,address,queryClient]);
  const view=enabled&&status.data?.intentId===flow.currentIntentId()?status.data:undefined;
  return {offline:!online,view,canAbandon:enabled&&flow.canAbandon(),abandon:abandonment.mutateAsync,action:enabled?flow.currentAction():null,pendingAction:enabled?flow.pendingAction():null,busy:execute.isPending || abandonment.isPending || status.isFetching,checking:status.isFetching,walletRecovery:adapter.signingRecovery??null,waitingForSignature,cancelSignatureWait:()=>flow.cancelSignatureWait(),fxBindingId:flow.currentFxBindingId(),execute:(action:ChainAction,fxBindingId?:string)=>execute.mutateAsync({action,fxBindingId}),error:enabled?status.error??(view&&['SUCCESS','CANCELLED'].includes(view.status)?null:abandonment.error??execute.error):null,refresh:()=>enabled?status.refetch():Promise.resolve(null)};
}

'use client';
import { createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { SessionView } from '@tourpay/shared-types';
import {PrivateOperationScope,type PrivateOperation} from '../../services/private-operation';
import { AuthFlow } from '../../services/auth-flow';
import { authApi } from '../../services/auth-api';
import { useWallet } from '../wallet/wallet-provider';
import type { WalletSession } from '../../services/wallet-adapter';
interface AuthContextValue {session:SessionView|null;busy:boolean;error:unknown;login:()=>Promise<void>;logout:()=>Promise<void>;operation:()=>PrivateOperation}
const Context=createContext<AuthContextValue|null>(null);
export function AuthProvider({children}:{children:ReactNode}) {
  const {session:wallet,adapter}=useWallet(),client=useQueryClient();
  const [privateScope]=useState(()=>new PrivateOperationScope());
  const [flow]=useState(()=>new AuthFlow(authApi,typeof window==='undefined'?undefined:localStorage));
  const [record,setRecord]=useState<{wallet:WalletSession|null;session:SessionView}|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState<unknown>(null);
  const previous=useRef<WalletSession|null>(null);
  const clearPrivate=useCallback(()=>{privateScope.invalidate();for(const key of ['ramp-config','simulated-accounts','ramps','ramp','fx-binding','fx-policy','profile','notifications','history','reports','trips','trip','fund','expenses','requests','merchant-orders','merchant-config','order','qr-trips','qr-fund','settlement']){void client.cancelQueries({queryKey:[key]});client.removeQueries({queryKey:[key]});}},[client,privateScope]);
  useEffect(()=>{
    let active=true;const old=previous.current;previous.current=wallet;
    const changed=!!old&&old!==wallet;
    if(changed)clearPrivate();
    const ready=changed?flow.logout():Promise.resolve();
    void ready.then(async()=>{
      if(!active)return;
      if(changed&&!wallet){setRecord(null);return;}
      const restored=await flow.restore(wallet?.address);
      if(active)setRecord(restored?{wallet,session:restored}:null);
    }).catch(e=>{if(active){setRecord(null);setError(e);}});
    return()=>{active=false;};
  },[wallet,flow,clearPrivate]);
  const session=record?.wallet===wallet&&record?record.session:null;
  privateScope.update(session?record:null,session?new Date(session.expiresAt).getTime():0);
  useEffect(()=>{const changed=()=>{flow.invalidate();setRecord(null);clearPrivate();};window.addEventListener('tourpay:session-mismatch',changed);return()=>window.removeEventListener('tourpay:session-mismatch',changed);},[flow,clearPrivate]);
  useEffect(()=>adapter.subscribe(()=>privateScope.invalidate()),[adapter,privateScope]);
  useEffect(()=>{privateScope.activate();return()=>privateScope.invalidate();},[privateScope]);
  useEffect(()=>{
    if(!session)return;
    const timer=setTimeout(()=>{setRecord(null);clearPrivate();void flow.logout().catch(()=>{});},Math.max(0,new Date(session.expiresAt).getTime()-Date.now()));
    return()=>clearTimeout(timer);
  },[session,flow,clearPrivate]);
  async function login(){
    if(!wallet)return;clearPrivate();setBusy(true);setError(null);
    try{const value=await flow.login(wallet.address,adapter);setRecord({wallet,session:value});}
    catch(e){setRecord(null);setError(e);}finally{setBusy(false);}
  }
  async function logout(){setRecord(null);clearPrivate();setBusy(true);setError(null);try{await flow.logout();}catch(e){setError(e);}finally{setBusy(false);}}
  return <Context.Provider value={{session,busy,error,login,logout,operation:()=>privateScope.capture(wallet?adapter.contextGuard(wallet.address):undefined)}}>{children}</Context.Provider>;
}
export function useAuth(){const value=useContext(Context);if(!value)throw new Error('AuthProvider is required');return value;}

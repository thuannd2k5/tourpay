'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { WalletAdapter, WalletSession } from '../../services/wallet-adapter';
import { StellarWalletAdapter } from '../../services/stellar-wallet-adapter';
import { varialWalletPort } from '../../services/varial-wallet-port';
import { WalletConnectPort,type WalletSigningRequest } from '../../services/walletconnect-port';
import { createWalletConnectProvider } from '../../services/walletconnect-provider';
export type WalletMethod='extension'|'walletconnect';
const Context=createContext<{adapter:WalletAdapter;session:WalletSession|null;pairingUri:string|null;method:WalletMethod;signingRequest:WalletSigningRequest|null;canOpenSigningRequest:(id:number)=>boolean;selectWallet:(method:WalletMethod)=>Promise<WalletAdapter>}|null>(null);
export function WalletProvider({children,adapter:provided}:{children:React.ReactNode;adapter?:WalletAdapter}) {
  const [pairingUri,setPairingUri]=useState<string|null>(null);
  const [signingRequest,setSigningRequest]=useState<WalletSigningRequest|null>(null);
  const [extension]=useState(()=>provided ?? new StellarWalletAdapter(varialWalletPort));
  const [mobilePort]=useState(()=>new WalletConnectPort(createWalletConnectProvider,setPairingUri,setSigningRequest));
  const [mobile]=useState(()=>new StellarWalletAdapter(mobilePort));
  const [adapter,setAdapter]=useState<WalletAdapter>(extension);
  const [method,setMethod]=useState<WalletMethod>('extension');
  const selected=useRef<WalletAdapter>(extension);
  const [session,setSession]=useState<WalletSession|null>(null);
  const queryClient=useQueryClient();
  useEffect(()=>{
    const stops=[extension,mobile].map(source=>source.subscribe(value=>{if(source===selected.current){queryClient.removeQueries({queryKey:['wallet']});setSession(value);}}));
    return()=>stops.forEach(stop=>stop());
  },[extension,mobile,queryClient]);
  async function selectWallet(value:WalletMethod):Promise<WalletAdapter> {
    const target=value==='extension'?extension:mobile;
    if(selected.current!==target) {
      await selected.current.disconnect();selected.current=target;setAdapter(target);setSession(null);queryClient.removeQueries({queryKey:['wallet']});
    }
    setMethod(value);return target;
  }
  const canOpenSigningRequest=(id:number)=>selected.current===mobile&&mobilePort.canOpenSigningRequest(id);
  return <Context.Provider value={{adapter,session,pairingUri,method,signingRequest,canOpenSigningRequest,selectWallet}}>{children}</Context.Provider>;
}
export function useWallet() {const value=useContext(Context);if(!value) throw new Error('WalletProvider is required');return value;}

'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { WalletAdapter, WalletSession } from '../../services/wallet-adapter';
import { StellarWalletAdapter } from '../../services/stellar-wallet-adapter';
import { varialWalletPort } from '../../services/varial-wallet-port';
const Context=createContext<{adapter:WalletAdapter;session:WalletSession|null}|null>(null);
export function WalletProvider({children,adapter:provided}:{children:React.ReactNode;adapter?:WalletAdapter}) {
  const [adapter]=useState(()=>provided ?? new StellarWalletAdapter(varialWalletPort));
  const [session,setSession]=useState<WalletSession|null>(null);
  const queryClient=useQueryClient();
  useEffect(()=>adapter.subscribe(value=>{queryClient.removeQueries({queryKey:['wallet']});setSession(value);}),[adapter,queryClient]);
  return <Context.Provider value={{adapter,session}}>{children}</Context.Provider>;
}
export function useWallet() {const value=useContext(Context);if(!value) throw new Error('WalletProvider is required');return value;}

'use client';
import {ConnectivityBanner} from '../features/pwa/connectivity-banner';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { WalletProvider } from '../features/wallet/wallet-provider';
import { AuthProvider } from '../features/auth/auth-provider';
export function Providers({children}: {children: React.ReactNode}) {
  const [client] = useState(() => new QueryClient({defaultOptions:{mutations:{networkMode:'always',retry:false}}}));
  return <QueryClientProvider client={client}><WalletProvider><AuthProvider><ConnectivityBanner/>{children}</AuthProvider></WalletProvider></QueryClientProvider>;
}

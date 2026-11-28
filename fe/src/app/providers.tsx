'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { WalletProvider } from '../features/wallet/wallet-provider';
import { AuthProvider } from '../features/auth/auth-provider';
export function Providers({children}: {children: React.ReactNode}) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}><WalletProvider><AuthProvider>{children}</AuthProvider></WalletProvider></QueryClientProvider>;
}

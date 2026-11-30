import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,renderHook,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import type {ReactNode} from 'react';
import type {WalletAdapter} from '../services/wallet-adapter';
import {useTransaction} from './use-transaction';
const api=vi.hoisted(()=>({prepare:vi.fn(),submit:vi.fn(),reconcile:vi.fn(),abandon:vi.fn()}));
vi.mock('../services/api-client',()=>({intentApi:api}));
const adapter:WalletAdapter={connect:async()=>({address:'wallet-A',networkPassphrase:'testnet'}),signTransaction:async()=> 'signed',signMessage:async()=> 'message',disconnect:async()=>{},subscribe:()=>()=>{},contextGuard:()=>async()=>{}};
beforeEach(()=>{localStorage.clear();sessionStorage.clear();vi.resetAllMocks();});afterEach(cleanup);
describe('transaction reconciliation presentation',()=>{
 it('clears the refused signer error after confirmed abandonment and unblocks another action',async()=>{
  api.prepare.mockImplementation(async(_actor:string,id:string)=>({intentId:id,unsignedXdr:'unsigned',networkPassphrase:'testnet',expiresAt:new Date(Date.now()+180000).toISOString()}));api.reconcile.mockImplementation(async id=>({intentId:id,status:'PREPARED',txHash:'a'.repeat(64),errorCode:null}));api.abandon.mockImplementation(async id=>({intentId:id,status:'CANCELLED',txHash:null,errorCode:null}));
  const refused={...adapter,signTransaction:async()=>{throw Error('User rejected');}},client=new QueryClient({defaultOptions:{queries:{retry:false}}}),wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>,{result,unmount}=renderHook(()=>useTransaction('wallet-A',refused),{wrapper});
  await waitFor(()=>expect(result.current.checking).toBe(false));await act(async()=>{try{await result.current.execute({action:'ADD_TRUSTLINE',input:{}});}catch{ /* Expected refusal. */ }});await waitFor(()=>expect(result.current.canAbandon).toBe(true));await act(async()=>{await result.current.abandon();});await waitFor(()=>expect(result.current.view?.status).toBe('CANCELLED'));expect(result.current.pendingAction).toBeNull();expect(result.current.error).toBeNull();expect(api.submit).not.toHaveBeenCalled();unmount();client.clear();
 });
  it('clears a lost submit error only when that intent succeeds, and still reports a later intent error',async()=>{
    api.prepare.mockImplementation(async(_actor:string,id:string)=>({intentId:id,unsignedXdr:'unsigned',networkPassphrase:'testnet',expiresAt:new Date(Date.now()+180000).toISOString()}));api.submit.mockRejectedValue(new Error('Lost submit reply'));api.reconcile.mockImplementation(async(id:string)=>({intentId:id,status:'UNKNOWN',txHash:'a'.repeat(64),errorCode:null}));
    const client=new QueryClient({defaultOptions:{queries:{retry:false}}}),wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>,{result,unmount}=renderHook(()=>useTransaction('wallet-A',adapter),{wrapper});
    await waitFor(()=>expect(result.current.checking).toBe(false));
    await act(async()=>{try{await result.current.execute({action:'ADD_TRUSTLINE',input:{}});}catch{ /* Expected simulated response loss. */ }});await waitFor(()=>expect(result.current.error?.message).toBe('Lost submit reply'));
    api.reconcile.mockImplementation(async(id:string)=>({intentId:id,status:'SUCCESS',txHash:'a'.repeat(64),errorCode:null}));await act(async()=>{await result.current.refresh();});await waitFor(()=>expect(result.current.view?.status).toBe('SUCCESS'));expect(result.current.error).toBeNull();expect(api.submit).toHaveBeenCalledTimes(1);
    api.submit.mockRejectedValue(new Error('New submit reply lost'));api.reconcile.mockImplementation(async(id:string)=>({intentId:id,status:'UNKNOWN',txHash:'b'.repeat(64),errorCode:null}));await act(async()=>{try{await result.current.execute({action:'ADD_TRUSTLINE',input:{}});}catch{ /* Expected simulated response loss. */ }});await waitFor(()=>expect(result.current.error?.message).toBe('New submit reply lost'));expect(api.prepare).toHaveBeenCalledTimes(2);unmount();client.clear();
  });
});

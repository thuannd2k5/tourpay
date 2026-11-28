import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Keypair } from '@stellar/stellar-sdk';
import { ConnectWallet } from './connect-wallet';
import { WalletProvider } from './wallet-provider';
import { StellarWalletAdapter } from '../../services/stellar-wallet-adapter';
import { TESTNET_PASSPHRASE, type WalletPort, type WalletSession } from '../../services/wallet-adapter';
function fixture() {
  const state={address:Keypair.random().publicKey(),networkPassphrase:TESTNET_PASSPHRASE};
  let watcher:((value:WalletSession|null)=>void)|undefined;
  const requests:string[]=[];
  const port:WalletPort={isConnected:async()=>({isConnected:true}),requestAccess:async()=>({address:state.address}),getAddress:async()=>({address:state.address}),getNetworkDetails:async()=>({networkPassphrase:state.networkPassphrase}),signTransaction:async()=>({signedTxXdr:'',signerAddress:state.address,error:{message:'User declined'}}),signMessage:async()=>({signedMessage:null,signerAddress:state.address}),disconnect:async()=>({}),watch:cb=>{watcher=cb;return()=>{watcher=undefined;};}};
  vi.stubGlobal('fetch',async(url:string,options?:RequestInit)=>{
    const path=new URL(url,window.location.origin).pathname.replace(/^\/api\/backend/,'');requests.push(path);
    const value=path.endsWith('/demo/config')?{ready:true,networkPassphrase:TESTNET_PASSPHRASE,assetCode:'DEMOUSD',issuer:Keypair.random().publicKey(),sacId:'C',merchantAddress:Keypair.random().publicKey()}:path.endsWith('/balances')?{address:state.address,funded:true,trustline:false,xlmBalance:'10000',demoUsdBalance:'0'}:path==='/v1/transaction-intents'?{intentId:'intent-1',unsignedXdr:'unsigned',networkPassphrase:TESTNET_PASSPHRASE,expiresAt:new Date(Date.now()+180000).toISOString()}:{intentId:'intent-1',status:'PREPARED',txHash:'a'.repeat(64),errorCode:null};
    if(options?.body) JSON.parse(String(options.body));
    return new Response(JSON.stringify(value),{status:200});
  });
  const adapter=new StellarWalletAdapter(port),client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
  render(<QueryClientProvider client={client}><WalletProvider adapter={adapter}><ConnectWallet/></WalletProvider></QueryClientProvider>);
  return {state,port,requests,adapter,emit:()=>watcher?.({...state}),client};
}
describe('wallet UI integration',()=>{
  beforeEach(()=>{sessionStorage.clear();localStorage.clear();});
  afterEach(()=>{cleanup();vi.unstubAllGlobals();});
  it('shows a network error without preparing any transaction on mainnet',async()=>{
    const f=fixture();f.state.networkPassphrase='mainnet';
    await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));
    await screen.findByText('Hãy chuyển ví sang Testnet rồi kết nối lại.');
    expect(f.requests).toHaveLength(0);
  });
  it('keeps a refused signature recoverable without submitting it',async()=>{
    const f=fixture();await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));
    await userEvent.click(await screen.findByRole('button',{name:'Cho phép nhận DEMOUSD'}));
    await screen.findByText('Bạn đã từ chối thao tác trong ví. Có thể thử lại khi sẵn sàng.');
    expect(f.requests.some(path=>path.endsWith('/submit'))).toBe(false);
    expect(screen.getByRole('button',{name:'Tiếp tục giao dịch đang mở'})).toBeTruthy();
    await f.adapter.disconnect();f.client.clear();
  });
  it('discards the old wallet screen and never submits a signature after account change',async()=>{
    const f=fixture();let finish!:(value:{signedTxXdr:string;signerAddress:string})=>void;
    f.port.signTransaction=()=>new Promise(resolve=>{finish=resolve;});
    await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));
    await userEvent.click(await screen.findByRole('button',{name:'Cho phép nhận DEMOUSD'}));
    await waitFor(()=>expect(finish).toBeTypeOf('function'));
    const oldAddress=f.state.address;
    await act(async()=>{f.state.address=Keypair.random().publicKey();f.emit();finish({signedTxXdr:'must-not-submit',signerAddress:oldAddress});});
    expect(screen.queryByText('Đã kết nối')).toBeNull();
    expect(f.requests.some(path=>path.endsWith('/submit'))).toBe(false);
    f.client.clear();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { hash,Keypair } from '@stellar/stellar-sdk';
import {WalletAccount} from './wallet-account';
import {useWallet} from './wallet-provider';
import { ConnectWallet } from './connect-wallet';
import { WalletProvider } from './wallet-provider';
import { StellarWalletAdapter } from '../../services/stellar-wallet-adapter';
import { AuthProvider } from '../auth/auth-provider';
import { TESTNET_PASSPHRASE, type WalletPort, type WalletSession } from '../../services/wallet-adapter';
import {WalletConnectPort,type WcProvider,type WcSession} from '../../services/walletconnect-port';
function TestAccount(){const wallet=useWallet();return wallet.session?<WalletAccount key={wallet.session.address} address={wallet.session.address}/>:null;}
function fixture(makePort?:(state:WalletSession,key:Keypair)=>WalletPort) {
  const key=Keypair.random(),state={address:key.publicKey(),networkPassphrase:TESTNET_PASSPHRASE};
  let watcher:((value:WalletSession|null)=>void)|undefined;
  const requests:string[]=[];
  let authenticated=false;
  const port:WalletPort={isConnected:async()=>({isConnected:true}),requestAccess:async()=>({address:state.address}),getAddress:async()=>({address:state.address}),getNetworkDetails:async()=>({networkPassphrase:state.networkPassphrase}),signTransaction:async()=>({signedTxXdr:'',signerAddress:state.address,error:{message:'User declined'}}),signMessage:async()=>({signedMessage:'login-proof',signerAddress:state.address}),disconnect:async()=>({}),watch:cb=>{watcher=cb;return()=>{watcher=undefined;};}};
  vi.stubGlobal('fetch',async(url:string,options?:RequestInit)=>{
    const path=new URL(url,window.location.origin).pathname.replace(/^\/api\/backend/,'');requests.push(path);
    const loginSession={userId:'test-user',address:state.address,displayName:null,expiresAt:new Date(Date.now()+3600000).toISOString()};
    if(path==='/v1/auth/session')return new Response(JSON.stringify(authenticated?loginSession:{}),{status:authenticated?200:401});
    if(path==='/v1/auth/challenge')return new Response(JSON.stringify({challengeId:'challenge',message:'TourPay sign-in',expiresAt:new Date(Date.now()+300000).toISOString()}));
    if(path==='/v1/auth/verify'){authenticated=true;return new Response(JSON.stringify(loginSession));}
    if(path==='/v1/auth/logout'){authenticated=false;return new Response('{}');}
    const value=path.endsWith('/demo/config')?{ready:true,networkPassphrase:TESTNET_PASSPHRASE,assetCode:'DEMOUSD',issuer:Keypair.random().publicKey(),sacId:'C',merchantAddress:Keypair.random().publicKey()}:path.endsWith('/balances')?{address:state.address,funded:true,trustline:false,xlmBalance:'10000',demoUsdBalance:'0'}:path==='/v1/transaction-intents'?{intentId:'intent-1',unsignedXdr:'unsigned',networkPassphrase:TESTNET_PASSPHRASE,expiresAt:new Date(Date.now()+180000).toISOString()}:{intentId:'intent-1',status:'PREPARED',txHash:'a'.repeat(64),errorCode:null};
    if(options?.body) JSON.parse(String(options.body));
    return new Response(JSON.stringify(value),{status:200});
  });
  const actualPort=makePort?.(state,key)??port,adapter=new StellarWalletAdapter(actualPort),client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
  render(<QueryClientProvider client={client}><WalletProvider adapter={adapter}><AuthProvider><ConnectWallet/><TestAccount/></AuthProvider></WalletProvider></QueryClientProvider>);
  return {state,port:actualPort,requests,adapter,emit:()=>watcher?.({...state}),client};
}
describe('wallet UI integration',()=>{
  beforeEach(()=>{sessionStorage.clear();localStorage.clear();});
  afterEach(()=>{cleanup();vi.unstubAllGlobals();});
  it('clears receipt and request caches when logging out',async()=>{const f=fixture();await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));await userEvent.click(await screen.findByRole('button',{name:'Đăng nhập bằng ví'}));await screen.findByText('Đã đăng nhập');f.client.setQueryData(['expenses','private-trip'],{secret:'receipt'});f.client.setQueryData(['requests','private-trip'],{secret:'request'});await userEvent.click(screen.getByRole('button',{name:'Đăng xuất'}));expect(f.client.getQueryData(['expenses','private-trip'])).toBeUndefined();expect(f.client.getQueryData(['requests','private-trip'])).toBeUndefined();f.client.clear();});
  it('shows native-wallet recovery after local stop and enables the same intent only after the peer answers and status is checked',async()=>{
    let rejectOld!:(error:unknown)=>void,completeLogin!:()=>void,xdrRequests=0;
    const f=fixture((state,key)=>{const session:WcSession={topic:'peer',expiry:Math.floor(Date.now()/1000)+600,namespaces:{stellar:{accounts:[`stellar:testnet:${state.address}`],methods:['stellar_signXDR','stellar_signMessage']}}};const p:WcProvider={session:undefined,connect:async()=>{p.session=session;return session;},request:async args=>{if(args.method==='stellar_signMessage')return new Promise(resolve=>{completeLogin=()=>resolve({signature:Buffer.from(key.sign(hash(new TextEncoder().encode('Stellar Signed Message:\n'+String(args.params.message))))).toString('base64')});});xdrRequests++;if(xdrRequests===1)return new Promise((_resolve,reject)=>{rejectOld=reject;});throw {code:5000,message:'User rejected the request'};},disconnect:async()=>{p.session=undefined;},cancelPairing:async()=>{},on:()=>{},removeListener:()=>{}};return new WalletConnectPort(async()=>p,()=>{});});
    await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));await userEvent.click(await screen.findByRole('button',{name:'Đăng nhập bằng ví'}));await waitFor(()=>expect(completeLogin).toBeTypeOf('function'));const prematureRecovery=!!screen.queryByRole('heading',{name:'Khôi phục xác nhận trong Varial'});await act(async()=>completeLogin());await screen.findByText('Đã đăng nhập');expect(prematureRecovery).toBe(false);await userEvent.click(await screen.findByRole('button',{name:'Cho phép nhận DEMOUSD'}));await waitFor(()=>expect(xdrRequests).toBe(1));await userEvent.click(screen.getByRole('button',{name:'Dừng chờ ký'}));await screen.findByRole('heading',{name:'Khôi phục xác nhận trong Varial'});expect(screen.queryByRole('button',{name:'Tiếp tục giao dịch đang mở'})).toBeNull();expect(xdrRequests).toBe(1);
    await act(async()=>{rejectOld({code:5000,message:'User rejected the request'});});await userEvent.click(screen.getByRole('button',{name:'Kiểm tra lại sau khi từ chối'}));const resume=await screen.findByRole('button',{name:'Tiếp tục giao dịch đang mở'});await waitFor(()=>expect(resume.hasAttribute('disabled')).toBe(false));await userEvent.click(resume);await screen.findByText('Bạn đã từ chối thao tác trong ví. Có thể thử lại khi sẵn sàng.');expect(xdrRequests).toBe(2);expect(f.requests.filter(p=>p==='/v1/transaction-intents')).toHaveLength(1);expect(f.requests.some(p=>p.endsWith('/submit'))).toBe(false);await f.adapter.disconnect();f.client.clear();
  });
  it('shows a network error without preparing any transaction on mainnet',async()=>{
    const f=fixture();f.state.networkPassphrase='mainnet';
    await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));
    await screen.findByText('Hãy chuyển ví sang Testnet rồi kết nối lại.');
    expect(f.requests.filter(path=>!path.startsWith('/v1/auth/'))).toHaveLength(0);
  });
  it('requires a signed-in wallet before preparing a payment',async()=>{
    const f=fixture();await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));
    await screen.findByRole('button',{name:'Đăng nhập bằng ví'});
    expect(screen.queryByRole('button',{name:'Cho phép nhận DEMOUSD'})).toBeNull();
    expect(f.requests).not.toContain('/v1/transaction-intents');
    await f.adapter.disconnect();f.client.clear();
  });
  it('keeps a refused signature recoverable without submitting it',async()=>{
    const f=fixture();await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));
    await userEvent.click(await screen.findByRole('button',{name:'Đăng nhập bằng ví'}));
    await screen.findByText('Đã đăng nhập');
    await userEvent.click(await screen.findByRole('button',{name:'Cho phép nhận DEMOUSD'}));
    await screen.findByText('Bạn đã từ chối thao tác trong ví. Có thể thử lại khi sẵn sàng.');
    expect(f.requests.some(path=>path.endsWith('/submit'))).toBe(false);
    expect(screen.getByRole('button',{name:'Tiếp tục giao dịch đang mở'})).toBeTruthy();
    await f.adapter.disconnect();f.client.clear();
  });
  it('can stop a silent wallet and ignore its late response, retaining the same intent for an explicit retry',async()=>{
    const f=fixture();let finish!:(value:{signedTxXdr:string;signerAddress:string})=>void;f.port.signTransaction=()=>new Promise(resolve=>{finish=resolve;});
    await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));await userEvent.click(await screen.findByRole('button',{name:'Đăng nhập bằng ví'}));await screen.findByText('Đã đăng nhập');await userEvent.click(await screen.findByRole('button',{name:'Cho phép nhận DEMOUSD'}));await waitFor(()=>expect(finish).toBeTypeOf('function'));
    await userEvent.click(screen.getByRole('button',{name:'Dừng chờ ký'}));await screen.findByText(/Đã dừng chờ phản hồi ký/);await act(async()=>{finish({signedTxXdr:'late-signed',signerAddress:f.state.address});});expect(f.requests.some(path=>path.endsWith('/submit'))).toBe(false);
    f.port.signTransaction=async()=>({signedTxXdr:'',signerAddress:f.state.address,error:{message:'User declined'}});await userEvent.click(await screen.findByRole('button',{name:'Tiếp tục giao dịch đang mở'}));await screen.findByText('Bạn đã từ chối thao tác trong ví. Có thể thử lại khi sẵn sàng.');expect(f.requests.filter(path=>path==='/v1/transaction-intents')).toHaveLength(1);expect(f.requests.some(path=>path.endsWith('/submit'))).toBe(false);await f.adapter.disconnect();f.client.clear();
  });
  it.each(['EXECUTE_REQUEST','CREATE_ORDER','RAMP_WITHDRAW'])('routes pending %s to its details and never signs from the personal wallet',async kind=>{
    const f=fixture(),sign=vi.spyOn(f.port,'signTransaction');localStorage.setItem(`tourpay:testnet:intent:${f.state.address}`,JSON.stringify({clientRequestId:'old',token:'qa',action:kind==='RAMP_WITHDRAW'?{action:'RAMP_WITHDRAW',input:{rampId:'ramp-1'}}:kind==='CREATE_ORDER'?{action:'CREATE_ORDER',input:{contractId:'contract',orderId:'FX-1',recipient:f.state.address,amountAtomic:'30000000'}}:{action:'EXECUTE_REQUEST',input:{tripId:'trip1',fundId:'12',contractId:'contract',requestId:'9',expectedVersion:2}},prepared:{intentId:'intent-1',unsignedXdr:'unsigned',networkPassphrase:TESTNET_PASSPHRASE,expiresAt:new Date(Date.now()+180000).toISOString()}}));
    await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));await userEvent.click(await screen.findByRole('button',{name:'Đăng nhập bằng ví'}));await screen.findByText('Đã đăng nhập');await screen.findByRole('button',{name:'Kiểm tra trạng thái giao dịch'});expect(screen.queryByRole('button',{name:'Tiếp tục giao dịch đang mở'})).toBeNull();expect(screen.getByRole('link',{name:'Mở giao dịch đang chờ'}).getAttribute('href')).toBe(kind==='RAMP_WITHDRAW'?'/wallet/ramps/ramp-1':kind==='CREATE_ORDER'?'/merchant':'/trips/trip1/requests');expect(sign).not.toHaveBeenCalled();await f.adapter.disconnect();f.client.clear();
  });
  it('discards the old wallet screen and never submits a signature after account change',async()=>{
    const f=fixture();let finish!:(value:{signedTxXdr:string;signerAddress:string})=>void;
    f.port.signTransaction=()=>new Promise(resolve=>{finish=resolve;});
    await userEvent.click(screen.getByRole('button',{name:'Kết nối Varial / Freighter'}));
    await userEvent.click(await screen.findByRole('button',{name:'Đăng nhập bằng ví'}));
    await screen.findByText('Đã đăng nhập');
    await userEvent.click(await screen.findByRole('button',{name:'Cho phép nhận DEMOUSD'}));
    await waitFor(()=>expect(finish).toBeTypeOf('function'));
    const oldAddress=f.state.address;
    await act(async()=>{f.state.address=Keypair.random().publicKey();f.emit();finish({signedTxXdr:'must-not-submit',signerAddress:oldAddress});});
    expect(screen.queryByText('Đã kết nối')).toBeNull();
    expect(f.requests.some(path=>path.endsWith('/submit'))).toBe(false);
    f.client.clear();
  });
});

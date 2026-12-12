import {afterEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Account,Asset,hash,Keypair,Operation,TransactionBuilder} from '@stellar/stellar-sdk';
import {createWalletConnectProvider} from '../../services/walletconnect-provider';
import {TESTNET_PASSPHRASE} from '../../services/wallet-adapter';
import type {WcProvider,WcSession} from '../../services/walletconnect-port';
import {WalletProvider,useWallet} from './wallet-provider';
import {AuthProvider} from '../auth/auth-provider';
import {WalletAccount} from './wallet-account';
import {ConnectWallet} from './connect-wallet';
vi.mock('../../services/walletconnect-provider',()=>({createWalletConnectProvider:vi.fn()}));
vi.mock('../../services/varial-wallet-port',()=>({varialWalletPort:{disconnect:async()=>({})}}));

function fixture(){
  vi.spyOn(navigator,'userAgent','get').mockReturnValue('iPhone');localStorage.clear();sessionStorage.clear();
  const key=Keypair.random(),address=key.publicKey(),events=new Map<string,Set<(v:unknown)=>void>>(),writes:string[]=[];
  const requests:{method:string;params:Record<string,unknown>;resolve:(v:unknown)=>void;reject:(v:unknown)=>void}[]=[];
  const session:WcSession={topic:'mobile-session',expiry:Math.floor(Date.now()/1000)+600,namespaces:{stellar:{accounts:[`stellar:testnet:${address}`],methods:['stellar_signMessage','stellar_signXDR']}}};
  const provider:WcProvider={connect:async()=>{provider.session=session;return session;},request:args=>new Promise((resolve,reject)=>requests.push({...args,resolve,reject})),disconnect:async()=>{provider.session=undefined;},cancelPairing:async()=>{},on:(name,cb)=>{if(!events.has(name))events.set(name,new Set());events.get(name)!.add(cb);},removeListener:(name,cb)=>{events.get(name)?.delete(cb);}};
  vi.mocked(createWalletConnectProvider).mockResolvedValue(provider);
  const unsigned=new TransactionBuilder(new Account(address,'1'),{fee:'100',networkPassphrase:TESTNET_PASSPHRASE}).addOperation(Operation.payment({destination:Keypair.random().publicKey(),asset:Asset.native(),amount:'1'})).setTimeout(180).build().toXDR();
  let loggedIn=false,submitted=false;
  const login={userId:'u',address,expiresAt:new Date(Date.now()+3600000).toISOString()},view=()=>({intentId:'intent',status:submitted?'SUCCESS':'PREPARED',txHash:'a'.repeat(64),errorCode:null});
  vi.stubGlobal('fetch',async(url:string,init?:RequestInit)=>{
    const path=new URL(url,window.location.origin).pathname.replace('/api/backend','');if(init?.method&&init.method!=='GET')writes.push(path);
    if(path==='/v1/auth/session')return new Response(JSON.stringify(loggedIn?login:{}),{status:loggedIn?200:401});
    if(path==='/v1/auth/challenge')return Response.json({challengeId:'c',message:'TourPay login QA',expiresAt:new Date(Date.now()+300000).toISOString()});
    if(path==='/v1/auth/verify'){loggedIn=true;return Response.json(login);}
    if(path==='/v1/auth/logout'){loggedIn=false;return Response.json({});}
    if(path.endsWith('/demo/config'))return Response.json({ready:true,networkPassphrase:TESTNET_PASSPHRASE,assetCode:'DEMOUSD',merchantAddress:address});
    if(path.endsWith('/balances'))return Response.json({address,funded:true,trustline:false,demoUsdBalance:'0.0000000',xlmBalance:'10000'});
    if(path==='/v1/transaction-intents')return Response.json({intentId:'intent',unsignedXdr:unsigned,networkPassphrase:TESTNET_PASSPHRASE,expiresAt:new Date(Date.now()+180000).toISOString()});
    if(path.endsWith('/submit'))submitted=true;return Response.json(view());
  });
  let wallet:ReturnType<typeof useWallet>|undefined;
  function Probe(){wallet=useWallet();return wallet.session?<WalletAccount key={wallet.session.address} address={wallet.session.address}/>:null;}
  const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
  render(<QueryClientProvider client={client}><WalletProvider><AuthProvider><Probe/><ConnectWallet/></AuthProvider></WalletProvider></QueryClientProvider>);
  const sent=(index:number)=>{const q=requests[index]!;for(const cb of events.get('session_request_sent')??[])cb({topic:session.topic,chainId:'stellar:testnet',id:index+1,request:{method:q.method,params:q.params}});};
  const answer=(index:number)=>{const q=requests[index]!;if(q.method==='stellar_signMessage')q.resolve({signature:Buffer.from(key.sign(hash(new TextEncoder().encode('Stellar Signed Message:\n'+String(q.params.message))))).toString('base64')});else{const tx=TransactionBuilder.fromXDR(String(q.params.xdr),TESTNET_PASSPHRASE);tx.sign(key);q.resolve({signedXDR:tx.toXDR()});}};
  return {requests,writes,sent,answer,disconnect:async()=>{await act(async()=>wallet?.adapter.disconnect());client.clear();}};
}
async function login(f:ReturnType<typeof fixture>){await userEvent.click(screen.getByRole('button',{name:'Kết nối ví iPhone / WalletConnect'}));await userEvent.click(await screen.findByRole('button',{name:'Đăng nhập bằng ví'}));await waitFor(()=>expect(f.requests).toHaveLength(1));await act(async()=>{f.sent(0);f.answer(0);});await screen.findByText('Đã đăng nhập');}
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});

describe('PWA signatures through actual shared provider',()=>{
  it('covers login and transaction requests; opening or focusing never sends an additional RPC',async()=>{
    const f=fixture();await userEvent.click(screen.getByRole('button',{name:'Kết nối ví iPhone / WalletConnect'}));await userEvent.click(await screen.findByRole('button',{name:'Đăng nhập bằng ví'}));await waitFor(()=>expect(f.requests).toHaveLength(1));
    expect(screen.queryByRole('link',{name:'Mở Varial để xác nhận'})).toBeNull();await act(async()=>f.sent(0));const link=screen.getByRole('link',{name:'Mở Varial để xác nhận'});expect(link.getAttribute('href')).toBe('freighterwallet://wc-redirect');link.addEventListener('click',event=>event.preventDefault());fireEvent.click(link);fireEvent.click(link);window.dispatchEvent(new Event('focus'));expect(f.requests).toHaveLength(1);
    await act(async()=>f.answer(0));await screen.findByText('Đã đăng nhập');expect(screen.queryByRole('link',{name:'Mở Varial để xác nhận'})).toBeNull();
    await userEvent.click(screen.getByRole('button',{name:'Cho phép nhận DEMOUSD'}));await waitFor(()=>expect(f.requests).toHaveLength(2));await act(async()=>f.sent(1));expect(screen.getByRole('link',{name:'Mở Varial để xác nhận'})).toBeTruthy();await act(async()=>f.answer(1));await screen.findByText('Giao dịch thành công');expect(f.writes.filter(p=>p.endsWith('/submit'))).toHaveLength(1);expect(f.requests).toHaveLength(2);await f.disconnect();
  });
  it('Stop hides handoff, ignores a late signature, then allows explicit retry and wallet Cancel',async()=>{
    const f=fixture();await login(f);await userEvent.click(screen.getByRole('button',{name:'Cho phép nhận DEMOUSD'}));await waitFor(()=>expect(f.requests).toHaveLength(2));await act(async()=>f.sent(1));expect(screen.getByRole('link',{name:'Mở Varial để xác nhận'})).toBeTruthy();
    await userEvent.click(screen.getByRole('button',{name:'Dừng chờ ký'}));expect(screen.queryByRole('link',{name:'Mở Varial để xác nhận'})).toBeNull();await act(async()=>f.answer(1));expect(f.writes.filter(p=>p.endsWith('/submit'))).toHaveLength(0);
    await userEvent.click(screen.getByRole('button',{name:'Kiểm tra trạng thái giao dịch'}));const resume=await screen.findByRole('button',{name:'Tiếp tục giao dịch đang mở'});await waitFor(()=>expect(resume.hasAttribute('disabled')).toBe(false));await userEvent.click(resume);await waitFor(()=>expect(f.requests).toHaveLength(3));await act(async()=>f.sent(2));expect(screen.getByRole('link',{name:'Mở Varial để xác nhận'})).toBeTruthy();await act(async()=>f.requests[2]!.reject({code:5000,message:'User rejected'}));await screen.findByText('Bạn đã từ chối thao tác trong ví. Có thể thử lại khi sẵn sàng.');expect(screen.queryByRole('link',{name:'Mở Varial để xác nhận'})).toBeNull();expect(f.writes.filter(p=>p==='/v1/transaction-intents')).toHaveLength(1);expect(f.writes.filter(p=>p.endsWith('/submit'))).toHaveLength(0);await f.disconnect();
  });
});

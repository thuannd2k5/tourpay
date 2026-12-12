vi.mock('next/navigation',()=>({useRouter:()=>({push:vi.fn()})}));
import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor,act} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {TESTNET_USDC} from '@tourpay/shared-types';
import {MerchantWorkspace} from '../merchant/merchant-client';
import {QrPaymentFlow} from '../qr/qr-payment-flow';
const m=vi.hoisted(()=>({address:'GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D',contract:'CBUBR54JO6RA7QEIJILFXCGQT2FDRNKCWA5XQVHF77XK27ZD36CBNZ5A',pending:null as import('@tourpay/shared-types').ChainAction|null,bindingId:undefined as string|undefined,read:vi.fn(),execute:vi.fn(),quote:vi.fn(),bind:vi.fn(),derive:vi.fn()}));
const policy={id:'policy',revision:'DEMO-FX-1',rates:{THB:{numerator:'35',denominator:'1'},VND:{numerator:'25000',denominator:'1'}}};
const snapshot={quoteId:'quote',purpose:'SPEND' as const,currency:'THB' as const,localMinor:'10500',usdcAtomic:'30000000',rounding:'UP_USDC_CENT' as const,policy};
vi.mock('../wallet/wallet-provider',()=>({useWallet:()=>({session:{address:m.address},adapter:{}})}));
vi.mock('../auth/auth-provider',()=>({useAuth:()=>({session:{userId:'u',address:m.address},operation:()=>({signal:new AbortController().signal,assertCurrent:()=>{}})})}));
vi.mock('../../hooks/use-transaction',()=>({useTransaction:()=>({execute:m.execute,busy:false,checking:false,pendingAction:m.pending,fxBindingId:m.bindingId,view:null,error:null,walletRecovery:null})}));
vi.mock('../../services/fx-api',()=>({readFxBinding:(...a:unknown[])=>m.read(...a),readFxPolicy:async()=>({...policy,supportedCurrencies:[{code:'THB',enabled:true}]}),createFxQuote:(...a:unknown[])=>m.quote(...a),createFxBinding:(...a:unknown[])=>m.bind(...a),deriveFxBinding:(...a:unknown[])=>m.derive(...a)}));
vi.mock('../../services/orders-api',()=>({ordersApi:{list:async()=>[],get:async()=>({contractId:m.contract,chainTimestamp:'100',ledger:'100',order:{merchantAddress:m.address,orderId:'FX-1',token:TESTNET_USDC.sacId,amountAtomic:'30000000',createdAt:'1',expiresAt:'901',paidAt:null,fx:{status:'VERIFIED',snapshot,digest:'a'.repeat(64)}}})}}));
vi.mock('../../services/trips-api',()=>({tripsApi:{list:async()=>[{id:'trip',name:'Bangkok',state:'ACTIVE',contractId:m.contract}]}}));
vi.mock('../../services/api-client',()=>({apiRequest:async()=>({contractId:m.contract,contractVersion:7,fund:{id:'1',assetCode:'USDC',state:'ACTIVE',memberAddresses:[m.address],balanceAtomic:'150000000'}})}));
vi.mock('../qr/qr-scanner',()=>({QrScanner:({onScan}:{onScan:(s:string)=>void})=><button onClick={()=>onScan(JSON.stringify({v:1,network:'testnet',contractId:m.contract,merchantAddress:m.address,orderId:'FX-1'}))}>Quét fixture</button>}));
afterEach(()=>{cleanup();m.pending=null;m.bindingId=undefined;vi.clearAllMocks();});
function mount(ui:React.ReactNode){const client=new QueryClient({defaultOptions:{queries:{retry:false}}});render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);return client;}
function binding(action:unknown){return {id:'binding',digest:'a'.repeat(64),snapshot,boundAction:action,expiresAt:new Date(Date.now()+300000).toISOString()};}
describe('frozen merchant and customer FX reviews',()=>{
 it('holds recovery until canonical content matches despite JSONB key reordering',async()=>{
  const action={action:'CREATE_ORDER' as const,input:{contractId:m.contract,orderId:'FX-1',amountAtomic:'30000000',recipient:m.address}};m.pending=action;m.bindingId='binding';let finish!:(v:unknown)=>void;m.read.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const client=mount(<MerchantWorkspace config={{contractId:m.contract,token:TESTNET_USDC.sacId,network:'testnet',supportsFx:true}}/>);
  const resume=await screen.findByRole('button',{name:'Tiếp tục giao dịch đang mở'});expect((resume as HTMLButtonElement).disabled).toBe(true);fireEvent.click(resume);expect(m.execute).not.toHaveBeenCalled();
  await act(async()=>finish(binding({input:{recipient:m.address,amountAtomic:'30000000',orderId:'FX-1',contractId:m.contract},action:'CREATE_ORDER'})));await screen.findByText('105,00 THB');await waitFor(()=>expect((resume as HTMLButtonElement).disabled).toBe(false));fireEvent.click(resume);await waitFor(()=>expect(m.execute).toHaveBeenCalledWith(action));client.clear();
 });
 it('quotes 105 THB, displays the frozen review, then signs 3 USDC with the binding ID',async()=>{
  m.quote.mockResolvedValue({...snapshot,id:'quote',expiresAt:new Date(Date.now()+300000).toISOString()});m.bind.mockImplementation(async(_a,_q,_s,action)=>binding(action));
  const client=mount(<MerchantWorkspace config={{contractId:m.contract,token:TESTNET_USDC.sacId,network:'testnet',supportsFx:true}}/>);
  await screen.findByRole('option',{name:'THB'});fireEvent.change(screen.getByLabelText('Mã đơn'),{target:{value:'FX-1'}});fireEvent.change(screen.getByLabelText('Loại tiền'),{target:{value:'THB'}});fireEvent.change(screen.getByLabelText('Số tiền · THB'),{target:{value:'105'}});fireEvent.click(screen.getByRole('button',{name:'Xem lại đơn'}));
  await screen.findByText('105,00 THB');expect(m.execute).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Ký tạo đơn'}));await waitFor(()=>expect(m.execute).toHaveBeenCalledWith(expect.objectContaining({action:'CREATE_ORDER',input:expect.objectContaining({amountAtomic:'30000000'})}),'binding'));client.clear();
 });
 it('derives the customer binding from the order instead of asking for a current-rate quote',async()=>{
  m.derive.mockImplementation(async(_a,_source,_s,action)=>binding(action));const client=mount(<QrPaymentFlow initialTrip="trip" initialReference={{v:1,network:"testnet",contractId:m.contract,merchantAddress:m.address,orderId:"FX-1"}}/>);
  fireEvent.click(await screen.findByRole('button',{name:'Xem lại yêu cầu'}));await screen.findByRole('button',{name:'Ký tạo yêu cầu trả QR'});
  expect(m.derive).toHaveBeenCalledWith(m.address,{orderRef:{merchantAddress:m.address,orderId:'FX-1'}},expect.objectContaining({requestKind:'QR'}),expect.anything(),expect.anything(),undefined);expect(m.quote).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Ký tạo yêu cầu trả QR'}));await waitFor(()=>expect(m.execute).toHaveBeenCalledWith(expect.objectContaining({action:'CREATE_QR_REQUEST'}),'binding'));client.clear();
 });
});

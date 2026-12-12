import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,cleanup,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import type {FundContext,TripView,ChainAction} from '@tourpay/shared-types';
import {FundPanel,displayFundAmount} from './fund-panel';
import {TripDetail} from '../trips/trips-client';
import {RequestSummary} from '../requests/approval-panel';
import type {RequestView} from '@tourpay/shared-types';
const state=vi.hoisted(()=>({address:'owner',wallet:'owner',execute:vi.fn(),busy:false,pendingAction:null as ChainAction|null}));
vi.mock('../auth/auth-provider',()=>({useAuth:()=>({session:{userId:'u1',address:state.address}})}));
vi.mock('../wallet/wallet-provider',()=>({useWallet:()=>({session:state.wallet?{address:state.wallet}:null,adapter:{}})}));
vi.mock('../../hooks/use-transaction',()=>({useTransaction:()=>({execute:state.execute,busy:state.busy,pendingAction:state.pendingAction,refresh:vi.fn(),view:null,error:null})}));
const trip:TripView={id:'trip1',name:'Chuyến đi',description:null,destination:null,startDate:null,endDate:null,ownerAddress:'owner',proposedFundId:'12',suggestedContributionAtomic:'1000000000',state:'ACTIVE',fundId:'12',contractId:'contract',members:['owner','b','c'].map(address=>({address,displayName:null,accepted:true,role:address==='owner'?'OWNER':'MEMBER'}))};
const context=():FundContext=>({contractId:'contract',history:[],fund:{id:'12',ownerAddress:'owner',state:'ACTIVE',memberAddresses:['owner','b','c'],invitedAddresses:[],contributions:[{address:'owner',amountAtomic:'1000000000'}],balanceAtomic:'4000000000',reservedAtomic:'0',ledger:'123'}});
function mount(data:FundContext){vi.stubGlobal('fetch',async()=>new Response(JSON.stringify(data)));const client=new QueryClient({defaultOptions:{queries:{retry:false}}});render(<QueryClientProvider client={client}><FundPanel trip={trip}/></QueryClientProvider>);return client;}
describe('fund actions UI',()=>{
  beforeEach(()=>{state.address='owner';state.wallet='owner';state.execute.mockReset();state.busy=false;state.pendingAction=null;});afterEach(()=>{cleanup();vi.unstubAllGlobals();});
  it('labels a new Circle USDC fund and contribution without relabelling the legacy fund',async()=>{
    const data=context();data.assetCode='USDC';data.fund!.assetCode='USDC';const client=mount(data);
    await screen.findByText('Số dư quỹ · USDC');expect(screen.getByLabelText(/^Số tiền góp · USDC/)).toBeTruthy();expect(screen.queryByText('Số dư quỹ · DEMOUSD')).toBeNull();client.clear();
  });
  it('displays the approved asset in a request summary instead of assuming every payment is DEMOUSD',()=>{
    const request:RequestView={id:'1',fundId:'12',creatorAddress:'owner',token:'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA',version:1,state:'APPROVED',input:{recipient:'merchant',amountAtomic:'30000000',allocations:[],memo:'Coffee'},approvalAddresses:[],createdAt:'1',expiresAt:'100',paidAt:null,reason:null,expenseId:null};
    const view=render(<RequestSummary request={request}/>);expect(screen.getByText('3.00 USDC')).toBeTruthy();view.rerender(<RequestSummary request={{...request,token:'CCQLO5SXR2P6M7TJD36P6RRHQB7DRATE7UL2LKKFIJM3K45NOVFQD2E5'}}/>);expect(screen.getByText('3.00 DEMOUSD')).toBeTruthy();
  });
  it('uses authoritative balance and submits only the explicitly entered whole-cent contribution',async()=>{
    const client=mount(context());await screen.findByText('400.00');expect(state.execute).not.toHaveBeenCalled();
    const input=screen.getByLabelText(/^Số tiền góp · DEMOUSD/);await userEvent.clear(input);await userEvent.type(input,'12.35');await userEvent.click(screen.getByRole('button',{name:'Ký góp quỹ'}));
    expect(state.execute).toHaveBeenCalledWith({action:'CONTRIBUTE',input:{tripId:'trip1',fundId:'12',contractId:'contract',amountAtomic:'123500000'}});
    client.clear();
  });
  it('rejects amounts with extra decimals without asking the wallet to sign',async()=>{
    const client=mount(context());const input=await screen.findByLabelText(/^Số tiền góp · DEMOUSD/);await userEvent.clear(input);await userEvent.type(input,'1.234');await userEvent.click(screen.getByRole('button',{name:'Ký góp quỹ'}));await screen.findByRole('alert');expect(state.execute).not.toHaveBeenCalled();client.clear();
  });
  it('keeps activation disabled until enough members accepted every invitation',async()=>{
    const data=context();data.fund={...data.fund!,state:'DRAFT',memberAddresses:['owner','b'],invitedAddresses:['c']};const client=mount(data);
    expect((await screen.findByRole('button',{name:'Kích hoạt và khóa danh sách'})).hasAttribute('disabled')).toBe(true);expect(state.execute).not.toHaveBeenCalled();client.clear();
  });
  it('shows read-only data when the connected wallet does not match the signed session',async()=>{
    state.wallet='other';const client=mount(context());await screen.findByText('400.00');expect(screen.queryByRole('button',{name:'Ký góp quỹ'})).toBeNull();expect(state.execute).not.toHaveBeenCalled();client.clear();
  });
  it('refreshing balances never starts a contribution',async()=>{
    const client=mount(context());await screen.findByText('400.00');await userEvent.click(screen.getByRole('button',{name:'Làm mới quỹ'}));await waitFor(()=>expect(state.execute).not.toHaveBeenCalled());client.clear();
  });
  it('routes a pending expense to its own request screen instead of signing from the contribution screen',async()=>{
    state.pendingAction={action:'EXECUTE_REQUEST',input:{tripId:'trip1',fundId:'12',contractId:'contract',requestId:'9',expectedVersion:2}};const client=mount(context());await screen.findByText('400.00');expect(screen.queryByRole('button',{name:'Tiếp tục giao dịch đang mở'})).toBeNull();expect(screen.getByRole('link',{name:'Mở giao dịch đang chờ ở màn hình trước'}).getAttribute('href')).toBe('/trips/trip1/requests');expect(state.execute).not.toHaveBeenCalled();client.clear();
  });
  it('formats aggregate balances larger than an individual classic account limit exactly',()=>expect(displayFundAmount('10000000000000000000')).toBe('1000000000000.00'));
  it('refreshes trip state and members when the fund read verifies a newer on-chain projection',async()=>{
    let verified=false;const data=context(),draft={...trip,name:'Chuyến đi',state:'DRAFT',members:[{address:'owner',accepted:false,role:'OWNER'}]},active={...draft,state:'ACTIVE',fundId:'12',contractId:'contract',members:['owner','b','c'].map(address=>({address,accepted:true,role:address==='owner'?'OWNER':'MEMBER'}))};
    vi.stubGlobal('fetch',async(url:string)=>{if(url.endsWith('/fund')){verified=true;return new Response(JSON.stringify(data));}return new Response(JSON.stringify(verified?active:draft));});
    const client=new QueryClient({defaultOptions:{queries:{retry:false}}});render(<QueryClientProvider client={client}><TripDetail id="trip1"/></QueryClientProvider>);
    await screen.findByText('400.00');await screen.findByText('ĐANG DIỄN RA');await screen.findByRole('heading',{name:'Thành viên · 3'});client.clear();
  });
});

it('starts Stellar activity collapsed and allows expanding it',async()=>{const data=context();data.history=[{kind:'contributed',txHash:'a'.repeat(64),amountAtomic:'10000000'}] as FundContext['history'];const client=mount(data);const title=await screen.findByText('Hoạt động trên Stellar');const details=title.closest('details');expect(details).not.toBeNull();expect(details!.open).toBe(false);await userEvent.click(title);expect(details!.open).toBe(true);await userEvent.click(title);expect(details!.open).toBe(false);client.clear();});

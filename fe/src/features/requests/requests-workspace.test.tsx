import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Keypair} from '@stellar/stellar-sdk';
import type {ChainAction,RequestsContext,TripView,TransactionView} from '@tourpay/shared-types';
import {RequestWorkspace} from './requests-client';
const state=vi.hoisted(()=>({address:'',execute:vi.fn(),action:null as ChainAction|null,pendingAction:null as ChainAction|null,view:null as TransactionView|null}));
vi.mock('../auth/auth-provider',()=>({useAuth:()=>({session:{address:state.address,userId:'u1'}})}));
vi.mock('../wallet/wallet-provider',()=>({useWallet:()=>({session:{address:state.address},adapter:{}})}));
vi.mock('../../hooks/use-transaction',()=>({useTransaction:()=>({...state,busy:false,error:null,refresh:vi.fn()})}));
const members=Array.from({length:3},()=>Keypair.random().publicKey());
const trip:TripView={id:'trip1',name:'Bangkok',ownerAddress:members[0]!,proposedFundId:'12',fundId:'12',contractId:'contract',state:'ACTIVE',description:null,destination:null,startDate:null,endDate:null,suggestedContributionAtomic:null,members:members.map((address,i)=>({address,displayName:null,accepted:true,role:i===0?'OWNER':'MEMBER'}))};
const context:RequestsContext={contractId:'contract',chainTimestamp:'1001',nextOffset:null,requests:[],fund:{id:'12',state:'ACTIVE',ownerAddress:members[0]!,memberAddresses:members,invitedAddresses:[],contributions:[],balanceAtomic:'3000000000',reservedAtomic:'0',availableAtomic:'3000000000',ledger:'1'}};
function mount(){const client=new QueryClient();render(<QueryClientProvider client={client}><RequestWorkspace trip={trip} context={context} onRefresh={()=>{}}/></QueryClientProvider>);return client;}
beforeEach(()=>{state.address=members[0]!;state.execute.mockReset();state.action=null;state.pendingAction=null;state.view=null;});afterEach(cleanup);
describe('wallet request workspace orchestration',()=>{
  it('reviews the exact split before opening a signature and creates one explicit request only on confirmation',async()=>{
    const client=mount();await userEvent.click(screen.getByRole('button',{name:'+ Tạo yêu cầu chi'}));await userEvent.type(screen.getByLabelText('Người nhận'),members[2]!);await userEvent.clear(screen.getByLabelText('Số tiền · DEMOUSD'));await userEvent.type(screen.getByLabelText('Số tiền · DEMOUSD'),'10.00');await userEvent.click(screen.getByRole('button',{name:'Xem lại yêu cầu'}));expect(state.execute).not.toHaveBeenCalled();await userEvent.click(screen.getByRole('button',{name:'Ký tạo yêu cầu'}));
    expect(state.execute).toHaveBeenCalledTimes(1);expect(state.execute.mock.calls[0]?.[0]).toMatchObject({action:'CREATE_REQUEST',input:{tripId:'trip1',fundId:'12',contractId:'contract',request:{amountAtomic:'100000000',allocations:[{memberAddress:members[0],amountAtomic:'33400000'},{memberAddress:members[1],amountAtomic:'33300000'},{memberAddress:members[2],amountAtomic:'33300000'}]}}});client.clear();
  });
  it('restores the same pending action without generating a new request or auto-signing',async()=>{
    const pending:ChainAction={action:'APPROVE_REQUEST',input:{tripId:'trip1',fundId:'12',contractId:'contract',requestId:'9',expectedVersion:2}};state.action=pending;state.pendingAction=pending;state.view={intentId:'intent',status:'PREPARED',txHash:'a'.repeat(64),errorCode:null};const client=mount();expect(state.execute).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'+ Tạo yêu cầu chi'}).hasAttribute('disabled')).toBe(true);await userEvent.click(screen.getByRole('button',{name:'Tiếp tục giao dịch đang mở'}));expect(state.execute).toHaveBeenCalledWith(pending);client.clear();
  });
});

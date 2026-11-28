import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,cleanup,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Keypair} from '@stellar/stellar-sdk';
import type {ChainAction,RequestsContext,TripView,TransactionView,RequestView} from '@tourpay/shared-types';
import {RequestWorkspace} from './requests-client';
const state=vi.hoisted(()=>({address:'',execute:vi.fn(),action:null as ChainAction|null,pendingAction:null as ChainAction|null,view:null as TransactionView|null}));
vi.mock('../auth/auth-provider',()=>({useAuth:()=>({session:{address:state.address,userId:'u1'}})}));
vi.mock('../wallet/wallet-provider',()=>({useWallet:()=>({session:{address:state.address},adapter:{}})}));
vi.mock('../../hooks/use-transaction',()=>({useTransaction:()=>({...state,busy:false,error:null,refresh:vi.fn()})}));
const members=Array.from({length:3},()=>Keypair.random().publicKey());
const trip:TripView={id:'trip1',name:'Bangkok',ownerAddress:members[0]!,proposedFundId:'12',fundId:'12',contractId:'contract',state:'ACTIVE',description:null,destination:null,startDate:null,endDate:null,suggestedContributionAtomic:null,members:members.map((address,i)=>({address,displayName:null,accepted:true,role:i===0?'OWNER':'MEMBER'}))};
const context:RequestsContext={contractId:'contract',chainTimestamp:'1001',nextOffset:null,requests:[],fund:{id:'12',state:'ACTIVE',ownerAddress:members[0]!,memberAddresses:members,invitedAddresses:[],contributions:[],balanceAtomic:'3000000000',reservedAtomic:'0',availableAtomic:'3000000000',ledger:'1'}};
function mount(data=context){const client=new QueryClient();render(<QueryClientProvider client={client}><RequestWorkspace trip={trip} context={data} onRefresh={()=>{}}/></QueryClientProvider>);return client;}
function request(id:string,memo:string,amount='800000000'):RequestView{return {id,fundId:'12',creatorAddress:members[1]!,token:'SAC',version:2,state:'PENDING',input:{memo,recipient:members[2]!,amountAtomic:amount,allocations:[{memberAddress:members[0]!,amountAtomic:amount}]},approvalAddresses:[],createdAt:'1000',expiresAt:'87400',paidAt:null,reason:null,expenseId:null};}
beforeEach(()=>{state.address=members[0]!;state.execute.mockReset();state.action=null;state.pendingAction=null;state.view=null;});afterEach(cleanup);
describe('wallet request workspace orchestration',()=>{
  it('reviews the exact split before opening a signature and creates one explicit request only on confirmation',async()=>{
    const client=mount();await userEvent.click(screen.getByRole('button',{name:'+ Tạo yêu cầu chi'}));await userEvent.type(screen.getByLabelText('Người nhận'),members[2]!);await userEvent.clear(screen.getByLabelText('Số tiền · DEMOUSD'));await userEvent.type(screen.getByLabelText('Số tiền · DEMOUSD'),'10.00');await userEvent.click(screen.getByRole('button',{name:'Xem lại yêu cầu'}));expect(state.execute).not.toHaveBeenCalled();await userEvent.click(screen.getByRole('button',{name:'Ký tạo yêu cầu'}));
    expect(state.execute).toHaveBeenCalledTimes(1);expect(state.execute.mock.calls[0]?.[0]).toMatchObject({action:'CREATE_REQUEST',input:{tripId:'trip1',fundId:'12',contractId:'contract',request:{amountAtomic:'100000000',allocations:[{memberAddress:members[0],amountAtomic:'33400000'},{memberAddress:members[1],amountAtomic:'33300000'},{memberAddress:members[2],amountAtomic:'33300000'}]}}});client.clear();
  });
  it('restores the same pending action without generating a new request or auto-signing',async()=>{
    const pending:ChainAction={action:'APPROVE_REQUEST',input:{tripId:'trip1',fundId:'12',contractId:'contract',requestId:'9',expectedVersion:2}};state.action=pending;state.pendingAction=pending;state.view={intentId:'intent',status:'PREPARED',txHash:'a'.repeat(64),errorCode:null};const client=mount({...context,requests:[request('8','Khoản khác','1200000000'),request('9','Khoản đang chờ')]});expect(state.execute).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'+ Tạo yêu cầu chi'}).hasAttribute('disabled')).toBe(true);
    const pendingPanel=within(screen.getByRole('region',{name:'Giao dịch đang mở'}));expect(pendingPanel.getByText('Khoản đang chờ')).toBeTruthy();expect(pendingPanel.getByText('80.00 DEMOUSD',{selector:'.request-amount'})).toBeTruthy();expect(pendingPanel.getByText(members[2]!)).toBeTruthy();expect(pendingPanel.queryByText('Khoản khác')).toBeNull();await userEvent.click(pendingPanel.getByRole('button',{name:'Tiếp tục giao dịch đang mở'}));expect(state.execute).toHaveBeenCalledWith(pending);client.clear();
  });
  it.each(['missing','new version','other fund'])('cannot resume a spend without matching original request details: %s',async scenario=>{
    state.pendingAction={action:'EXECUTE_REQUEST',input:{tripId:'trip1',fundId:scenario==='other fund'?'13':'12',contractId:'contract',requestId:'9',expectedVersion:2}};state.action=state.pendingAction;
    const r={...request('9','Yêu cầu cần kiểm tra'),state:'APPROVED' as const,version:scenario==='new version'?3:2};const client=mount({...context,requests:scenario==='missing'?[]:[r]});expect(screen.queryByRole('button',{name:'Tiếp tục giao dịch đang mở'})).toBeNull();expect(state.execute).not.toHaveBeenCalled();client.clear();
  });
  it('keeps the full draft when returning from review to edit',async()=>{
    const client=mount();await userEvent.click(screen.getByRole('button',{name:'+ Tạo yêu cầu chi'}));await userEvent.type(screen.getByLabelText('Mô tả khoản chi'),'Bữa tối');await userEvent.type(screen.getByLabelText('Người nhận'),members[2]!);await userEvent.clear(screen.getByLabelText('Số tiền · DEMOUSD'));await userEvent.type(screen.getByLabelText('Số tiền · DEMOUSD'),'10.00');await userEvent.click(screen.getByRole('radio',{name:'Nhập phần riêng'}));await userEvent.click(screen.getAllByRole('checkbox')[2]!);
    for(const [i,part] of ['4.00','6.00'].entries()){await userEvent.clear(screen.getByLabelText(`Phần chi ${members[i]}`));await userEvent.type(screen.getByLabelText(`Phần chi ${members[i]}`),part);}
    await userEvent.click(screen.getByRole('button',{name:'Xem lại yêu cầu'}));await userEvent.click(screen.getByRole('button',{name:'Quay lại chỉnh sửa'}));expect((screen.getByLabelText('Người nhận') as HTMLInputElement).value).toBe(members[2]);expect((screen.getByLabelText('Mô tả khoản chi') as HTMLInputElement).value).toBe('Bữa tối');expect((screen.getByLabelText('Số tiền · DEMOUSD') as HTMLInputElement).value).toBe('10.00');expect((screen.getByRole('radio',{name:'Nhập phần riêng'}) as HTMLInputElement).checked).toBe(true);expect((screen.getAllByRole('checkbox')[2] as HTMLInputElement).checked).toBe(false);expect((screen.getByLabelText(`Phần chi ${members[1]}`) as HTMLInputElement).value).toBe('6.00');expect(state.execute).not.toHaveBeenCalled();client.clear();
  });
});

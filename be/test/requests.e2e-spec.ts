import 'reflect-metadata';
import {beforeAll,afterAll,describe,it,expect,vi} from 'vitest';
import {Keypair} from '@stellar/stellar-sdk';
import {testDatabase} from './helpers/test-database';
import {TripsService} from '../src/modules/trips/trips.service';
import {RequestsService} from '../src/modules/requests/requests.service';
import type {FundsService} from '../src/modules/funds/funds.service';
import type {FundReader} from '../src/blockchain/fund-reader';
const database=testDatabase(),trips=new TripsService(database.db),contractId='CCN3EIPJZRNO5ZURV24DECXRPEQJRBIQ2ZSZLIRY42VRZUIC4FZ7QEMQ',asset='CCQLO5SXR2P6M7TJD36P6RRHQB7DRATE7UL2LKKFIJM3K45NOVFQD2E5';
const funds={synchronize:vi.fn(),project:vi.fn()},reader={deployment:()=>({contractId,sacId:asset,contractVersion:3}),query:vi.fn()},service=new RequestsService(database.db,trips,funds as unknown as FundsService,reader as unknown as FundReader);
async function actor(){const address=Keypair.random().publicKey(),u=await database.db.user.create({data:{walletAddress:address}});return {userId:u.id,address};}
describe('private request reads and payment receipts',()=>{
  beforeAll(()=>database.start(),60000);afterAll(()=>database.stop());
  it('denies another user before reading requests from RPC',async()=>{
    const a=await actor(),b=await actor(),trip=await trips.create(a,{name:'Chi phí riêng'});reader.query.mockClear();funds.synchronize.mockClear();await expect(service.get(b,trip.id)).rejects.toThrow();expect(reader.query).not.toHaveBeenCalled();expect(funds.synchronize).not.toHaveBeenCalled();
  });
  it('does not reinterpret a legacy fund as supporting spending',async()=>{
    const a=await actor(),trip=await trips.create(a,{name:'Giữ quỹ cũ'});funds.synchronize.mockResolvedValue({contractId,fund:{id:trip.proposedFundId},supportsSpending:false});reader.query.mockClear();await expect(service.get(a,trip.id)).rejects.toThrow('chưa hỗ trợ');expect(reader.query).not.toHaveBeenCalled();
  });
  it.each(['verified fund','concurrent projection','indexed payment'])('refuses a request snapshot older than the %s',async boundary=>{
    const a=await actor(),b=await actor(),c=await actor(),trip=await trips.create(a,{name:'Không lùi trạng thái yêu cầu'}),members=[a.address,b.address,c.address];
    const fund={id:BigInt(trip.proposedFundId),owner:a.address,state:['Active'],members,invited:[],contributions:Object.fromEntries(members.map(m=>[m,1000000000n])),expenses:Object.fromEntries(members.map(m=>[m,0n])),balance:3000000000n,reserved:0n};
    funds.synchronize.mockResolvedValue({contractId,supportsSpending:true,fund:{id:trip.proposedFundId,ledger:boundary==='verified fund'?'102':'100'}});reader.query.mockResolvedValue({value:[fund,[],1200n,0],ledger:101});
    if(boundary==='concurrent projection')await database.db.trip.update({where:{id:trip.id},data:{fundSyncedLedger:102n}});
    if(boundary==='indexed payment')await database.db.paymentProjection.create({data:{network:'testnet',contractId,fundId:trip.proposedFundId,requestId:'1',expenseId:'1',version:1n,recipient:c.address,amountAtomic:'10000000',allocations:[{memberAddress:a.address,amountAtomic:'10000000'}],txHash:'e'.repeat(64),ledger:102n}});
    await expect(service.get(a,trip.id)).rejects.toThrow('cũ');
  });
  it('returns paid allocations and the unique matching receipt without counting it a second time',async()=>{
    const a=await actor(),b=await actor(),c=await actor(),trip=await trips.create(a,{name:'Thanh toán khách sạn'}),members=[a.address,b.address,c.address],map=Object.fromEntries(members.map(m=>[m,1000000000n])),expenses=Object.fromEntries(members.map(m=>[m,400000000n]));
    const fund={id:BigInt(trip.proposedFundId),owner:a.address,state:['Active'],members,invited:[],contributions:map,expenses,balance:1800000000n,reserved:0n};
    const request={id:1n,fund_id:BigInt(trip.proposedFundId),creator:a.address,token:asset,version:1,state:['Paid'],input:{recipient:c.address,amount:1200000000n,allocations:members.map(member=>({member,amount:400000000n})),memo:'Khách sạn'},approvals:[b.address,c.address],created_at:1000n,expires_at:87400n,paid_at:1100n,reason:null,expense_id:1n};
    funds.synchronize.mockResolvedValue({contractId,supportsSpending:true,fund:{id:trip.proposedFundId,ledger:'99'}});reader.query.mockResolvedValue({value:[fund,[request],1200n,1],ledger:100});
    const key={network:'testnet',contractId,fundId:trip.proposedFundId,requestId:'1'},hash='d'.repeat(64);
    await database.db.paymentProjection.create({data:{...key,expenseId:'1',version:1n,recipient:c.address,amountAtomic:'1200000000',allocations:members.map(memberAddress=>({memberAddress,amountAtomic:'400000000'})),txHash:hash,ledger:99n}});
    const result=await service.get(a,trip.id);expect(result.fund.balanceAtomic).toBe('1800000000');expect(result.fund.spentAtomic).toBe('1200000000');expect(result.requests[0]).toMatchObject({state:'PAID',txHash:hash,expenseId:'1'});expect(result.nextOffset).toBeNull();expect(await database.db.paymentProjection.count({where:key})).toBe(1);
  });
});

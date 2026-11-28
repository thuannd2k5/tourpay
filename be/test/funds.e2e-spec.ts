import 'reflect-metadata';
import {beforeAll,afterAll,describe,it,expect,vi} from 'vitest';
import {Contract,Keypair,nativeToScVal,type rpc} from '@stellar/stellar-sdk';
import {testDatabase} from './helpers/test-database';
import {TripsService} from '../src/modules/trips/trips.service';
import {FundsService} from '../src/modules/funds/funds.service';
import type {FundReader} from '../src/blockchain/fund-reader';
import type {FundDetail} from '@tourpay/shared-types';
import {EventProjector} from '../src/blockchain/event-projector';
const database=testDatabase(),trips=new TripsService(database.db),contractId='CCN3EIPJZRNO5ZURV24DECXRPEQJRBIQ2ZSZLIRY42VRZUIC4FZ7QEMQ';
const reader={read:vi.fn(),deployment:()=>({contractId})};
const funds=new FundsService(database.db,trips,reader as unknown as FundReader);
async function actor(){const address=Keypair.random().publicKey(),u=await database.db.user.create({data:{walletAddress:address}});return {userId:u.id,address};}
function snapshot(id:string,owner:string,member:string,ledger='100'):FundDetail{return {id,ownerAddress:owner,state:'DRAFT',memberAddresses:[owner],invitedAddresses:[member],contributions:[{address:owner,amountAtomic:'0'}],balanceAtomic:'0',reservedAtomic:'0',ledger};}
describe('verified fund projection in PostgreSQL',()=>{
  beforeAll(()=>database.start(),60000);afterAll(()=>database.stop());
  it('grants invitation visibility only from verified chain data; late reads never erase acceptance or activation',async()=>{
    const a=await actor(),b=await actor(),trip=await trips.create(a,{name:'Nhóm trên Stellar'}),f=snapshot(trip.proposedFundId,a.address,b.address);
    expect(await trips.list(b)).toHaveLength(0);
    reader.read.mockResolvedValue(f);await funds.get(a,trip.id);
    expect((await trips.get(b,trip.id)).members.find(m=>m.address===b.address)?.accepted).toBe(false);
    const c=await actor(),active={...f,state:'ACTIVE' as const,ledger:'102',invitedAddresses:[],memberAddresses:[a.address,b.address,c.address],contributions:[a,b,c].map(p=>({address:p.address,amountAtomic:'0'}))};
    await funds.project(trip.id,active,contractId);await funds.project(trip.id,f,contractId);
    expect((await trips.get(b,trip.id)).state).toBe('ACTIVE');expect((await trips.get(b,trip.id)).members.every(m=>m.accepted)).toBe(true);
  });
  it('rejects cross-trip targets and cannot bypass on-chain membership or activation',async()=>{
    const a=await actor(),b=await actor(),trip=await trips.create(a,{name:'Đúng quỹ'}),input={tripId:trip.id,fundId:trip.proposedFundId,contractId};
    reader.read.mockResolvedValue(snapshot(input.fundId,a.address,b.address));await funds.get(a,trip.id);
    await expect(funds.authorize(a.address,{action:'CONTRIBUTE',input:{...input,amountAtomic:'10000000'}})).rejects.toThrow();
    await expect(funds.authorize(b.address,{action:'ACTIVATE_FUND',input})).rejects.toThrow();
    await expect(funds.authorize(a.address,{action:'CREATE_FUND',input:{...input,fundId:'2'}})).rejects.toThrow();
    await expect(funds.authorize(a.address,{action:'ACTIVATE_FUND',input})).rejects.toThrow();
    await expect(funds.authorize(b.address,{action:'ACCEPT_INVITE',input})).resolves.toBeUndefined();
  });
  it('does not create or erase a linked fund when RPC is unavailable',async()=>{
    const a=await actor(),trip=await trips.create(a,{name:'Chờ dữ liệu mạng'});
    reader.read.mockRejectedValueOnce(new Error('RPC timeout'));await expect(funds.get(a,trip.id)).rejects.toThrow();expect((await trips.get(a,trip.id)).fundId).toBeNull();
    const b=await actor();await funds.project(trip.id,snapshot(trip.proposedFundId,a.address,b.address),contractId);
    reader.read.mockResolvedValue(null);await expect(funds.get(a,trip.id)).rejects.toThrow();expect((await trips.get(a,trip.id)).fundId).toBe(trip.proposedFundId);
  });
  it('rejects a projected owner/id mismatch without changing metadata permissions',async()=>{
    const a=await actor(),b=await actor(),trip=await trips.create(a,{name:'Không chiếm chuyến đi'});
    await funds.project(trip.id,snapshot(trip.proposedFundId,b.address,a.address),contractId);
    expect((await trips.get(a,trip.id)).fundId).toBeNull();await expect(trips.get(b,trip.id)).rejects.toThrow();
  });
  it('refuses an RPC snapshot older than the linked ledger instead of displaying a lower balance',async()=>{
    const a=await actor(),b=await actor(),trip=await trips.create(a,{name:'Không lùi số dư'}),f=snapshot(trip.proposedFundId,a.address,b.address,'200');
    await funds.project(trip.id,f,contractId);reader.read.mockResolvedValue({...f,ledger:'199'});
    await expect(funds.get(a,trip.id)).rejects.toThrow('Stellar');
  });
  it('persists events and cursor atomically, deduplicates after restart and retains cursor on malformed data',async()=>{
    const address=Keypair.random().publicKey(),hash='b'.repeat(64),page={latestLedger:300,oldestLedger:1,latestLedgerCloseTime:'1',oldestLedgerCloseTime:'1',cursor:'0000000000000000001-0000000000',events:[{id:'0000000000000000001-0000000000',type:'contract',ledger:300,ledgerClosedAt:'2026-11-28T00:00:00Z',transactionIndex:1,operationIndex:0,txHash:hash,contractId:new Contract(contractId),topic:[nativeToScVal('fund_created',{type:'symbol'}),nativeToScVal(0n,{type:'u64'})],value:nativeToScVal({owner:nativeToScVal(address,{type:'address'})})}]} as rpc.Api.GetEventsResponse;
    const projector=new EventProjector(database.db,reader as unknown as FundReader,funds);await projector.savePage(contractId,page);
    await new EventProjector(database.db,reader as unknown as FundReader,funds).savePage(contractId,page);
    expect(await database.db.chainEvent.count({where:{txHash:hash}})).toBe(1);
    const cursor=await database.db.syncCursor.findUnique({where:{network_contractId:{network:'testnet',contractId}}});expect(cursor?.eventCursor).toBe(page.cursor);
    await expect(projector.savePage(contractId,{...page,cursor:'next',events:[{...page.events[0]!,txHash:'bad'}]})).rejects.toThrow();
    expect((await database.db.syncCursor.findUnique({where:{network_contractId:{network:'testnet',contractId}}}))?.eventCursor).toBe(page.cursor);
  });
});

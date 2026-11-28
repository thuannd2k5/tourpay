import 'reflect-metadata';
import { afterAll,beforeAll,describe,expect,it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { TripsService } from '../src/modules/trips/trips.service';
import { testDatabase } from './helpers/test-database';
const database=testDatabase(),trips=new TripsService(database.db);
async function actor() {const address=Keypair.random().publicKey();const u=await database.db.user.create({data:{walletAddress:address}});return {userId:u.id,address};}
describe('private trip metadata in PostgreSQL',()=>{
  beforeAll(()=>database.start(),60000);afterAll(()=>database.stop());
  it('creates a draft without claiming an on-chain fund or accepted membership',async()=>{
    const owner=await actor(),trip=await trips.create(owner,{name:'Bangkok tháng 12',destination:'Bangkok',startDate:'2026-12-01',endDate:'2026-12-05',suggestedContribution:'100.00'});
    expect(trip.state).toBe('DRAFT');expect(trip.fundId).toBeNull();expect(trip.contractId).toBeNull();
    expect(BigInt(trip.proposedFundId)).toBeGreaterThan(0n);expect(BigInt(trip.proposedFundId)).toBeLessThanOrEqual(18446744073709551615n);
    expect(trip.members).toEqual([{address:owner.address,displayName:null,accepted:false,role:'OWNER'}]);
    expect(trip.suggestedContributionAtomic).toBe('1000000000');
  });
  it('does not list, disclose or edit another user trip',async()=>{
    const a=await actor(),b=await actor(),trip=await trips.create(a,{name:'Chuyến đi riêng'});
    expect(await trips.list(b)).toEqual([]);
    await expect(trips.get(b,trip.id)).rejects.toThrow();
    await expect(trips.update(b,trip.id,{name:'Tên giả'})).rejects.toThrow();
    expect((await trips.get(a,trip.id)).name).toBe('Chuyến đi riêng');
  });
  it('lets an invited member read the trip but only the owner edit metadata',async()=>{
    const a=await actor(),b=await actor(),trip=await trips.create(a,{name:'Chuyến đi nhóm',destination:'Bangkok'});
    await database.db.tripMember.create({data:{tripId:trip.id,userId:b.userId}});
    expect((await trips.list(b)).map(t=>t.id)).toContain(trip.id);
    expect((await trips.get(b,trip.id)).members).toHaveLength(2);
    await expect(trips.update(b,trip.id,{name:'Thành viên sửa'})).rejects.toThrow();
    expect((await trips.update(a,trip.id,{name:'Bangkok mới'})).name).toBe('Bangkok mới');
    expect((await trips.get(a,trip.id)).destination).toBe('Bangkok');
  });
  it('rejects malformed dates or attempts to set financial/authorization fields',async()=>{
    const a=await actor();
    for(const input of [{name:''},{name:'abc',startDate:'2026-12-05',endDate:'2026-12-01'},{name:'abc',startDate:'2026-02-31',endDate:'2026-03-05'},{name:'abc',state:'ACTIVE'},{name:'abc',fundId:'10'},{name:'abc',ownerId:a.userId}])await expect(trips.create(a,input)).rejects.toThrow();
  });
});

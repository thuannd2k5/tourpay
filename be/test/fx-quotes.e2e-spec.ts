import {beforeAll,afterAll,describe,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {Keypair} from '@stellar/stellar-sdk';
import {FxQuotesService} from '../src/modules/fx/fx-quotes.service';
import {testDatabase as fxDatabase} from './helpers/test-database';
const f=fxDatabase(),db=f.db;let service:FxQuotesService;
async function actor(){const address=Keypair.random().publicKey(),u=await db.user.create({data:{walletAddress:address}});return {userId:u.id,address};}
const input=()=>({clientRequestId:randomUUID(),purpose:'SPEND' as const,currency:'THB' as const,localMinor:'10500'});
describe('owner-bound immutable FX quotes',()=>{
 beforeAll(async()=>{await f.start();service=new FxQuotesService(db);await service.onModuleInit();},45000);afterAll(()=>f.stop());
 it('returns the same quote on retries, rejects changed input and foreign ownership',async()=>{
  const a=await actor(),b=await actor(),i=input(),q=await service.create(a,i);expect(q.usdcAtomic).toBe('30000000');
  const retries=await Promise.all([service.create(a,i),service.create(a,i)]);expect(retries.map(v=>v.id)).toEqual([q.id,q.id]);
  await expect(service.create(a,{...i,localMinor:'10600'})).rejects.toThrow();await expect(service.getOwned(b,q.id)).rejects.toThrow();
  await expect(service.create({...a,address:b.address},input())).rejects.toThrow();
 });
 it('consumes a quote idempotently for one binding and refuses expiry',async()=>{
  const a=await actor(),q=await service.create(a,input()),key=randomUUID();
  await service.consumeForBinding(a,q.id,key);await service.consumeForBinding(a,q.id,key);
  await expect(service.consumeForBinding(a,q.id,randomUUID())).rejects.toThrow();
  const expired=await service.create(a,input());vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(Date.now()+301_000);
  try{await expect(service.consumeForBinding(a,expired.id,randomUUID())).rejects.toThrow();}finally{vi.useRealTimers();}
 });
 it('pins the old policy and refuses editing a referenced policy',async()=>{
  const a=await actor(),q=await service.create(a,input());
  const next=await db.fxRatePolicy.create({data:{revision:'DEMO-FX-2',rates:{VND:{numerator:'26000',denominator:'1'},THB:{numerator:'40',denominator:'1'}}}});
  expect((await service.getOwned(a,q.id)).policy.rates.THB.numerator).toBe('35');
  expect((await service.create(a,input())).policy.id).toBe(next.id);
  await expect(db.fxRatePolicy.update({where:{id:q.policy.id},data:{rates:{}}})).rejects.toThrow();
 });
 it('keeps ramps disabled and rejects unexpected input fields and currencies',async()=>{
  const a=await actor();
  for(const i of [{...input(),purpose:'DEPOSIT'},{...input(),purpose:'WITHDRAW',usdcAtomic:'10000000'},{...input(),currency:'EUR'},{...input(),rate:'1'},{...input(),localMinor:'01'}])await expect(service.create(a,i as never)).rejects.toThrow();
 });
});

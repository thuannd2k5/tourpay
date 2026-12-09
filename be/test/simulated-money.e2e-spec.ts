import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {Keypair} from '@stellar/stellar-sdk';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {testDatabase} from './helpers/test-database';
import {FiatLedgerService} from '../src/modules/simulated-money/fiat-ledger.service';
import {SimulationRecoveryJournal} from '../src/modules/ramps/recovery-journal';
import type {AppConfig} from '../src/config/env';
const f=testDatabase(),db=f.db,reserve=Keypair.random().publicKey();let ledger:FiatLedgerService,directory:string;
const config={simulation:{enabled:true,reserveAddress:reserve}} as AppConfig;
async function user(){const u=await db.user.create({data:{walletAddress:Keypair.random().publicKey()}});await ledger.allow(u.walletAddress);return {userId:u.id,address:u.walletAddress};}
describe('simulation fiat ledger',()=>{
 beforeAll(async()=>{await f.start();directory=await mkdtemp(join(tmpdir(),'tourpay-ramp-ledger-'));ledger=new FiatLedgerService(db,config,new SimulationRecoveryJournal(directory));},45000);
 afterAll(async()=>{await f.stop();if(directory&&resolve(directory).startsWith(join(resolve(tmpdir()),'tourpay-ramp-ledger-')))await rm(directory,{recursive:true,force:true});});
 it('grants once, balances each currency, and keeps holds separate from booked money',async()=>{
  const actor=await user();await ledger.grantOnce(actor.address);await ledger.grantOnce(actor.address);
  expect(await ledger.accounts(actor)).toEqual([{currency:'VND',bookedMinor:'500000',heldMinor:'0',availableMinor:'500000',simulation:true},{currency:'THB',bookedMinor:'100000',heldMinor:'0',availableMinor:'100000',simulation:true}]);
  await ledger.transaction(tx=>ledger.hold(actor.userId,'VND','125000','hold:'+actor.userId,tx));
  expect((await ledger.accounts(actor))[0]).toMatchObject({bookedMinor:'500000',heldMinor:'125000',availableMinor:'375000'});
  const sums=await db.fiatPosting.groupBy({by:['currency'],_sum:{amountMinor:true}});expect(sums.every(s=>s._sum.amountMinor?.toString()==='0')).toBe(true);
 });
 it('serializes competing holds and idempotent grant attempts without allowing a negative balance',async()=>{
  const actor=await user();await Promise.all([ledger.grantOnce(actor.address),ledger.grantOnce(actor.address)]);
  const results=await Promise.allSettled(['a','b'].map(key=>ledger.transaction(tx=>ledger.hold(actor.userId,'VND','300000',actor.userId+key,tx))));expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  expect((await ledger.accounts(actor))[0]).toMatchObject({bookedMinor:'500000',heldMinor:'300000',availableMinor:'200000'});
 });
 it('does not expose another wallet, accept an unsupported currency or grant to the reserve',async()=>{
  const actor=await user();await ledger.grantOnce(actor.address);await expect(ledger.accounts({...actor,address:Keypair.random().publicKey()})).rejects.toThrow();
  await expect(ledger.transaction(tx=>ledger.hold(actor.userId,'USD' as never,'1','bad',tx))).rejects.toThrow();
  await db.user.create({data:{walletAddress:reserve}});await expect(ledger.allow(reserve)).rejects.toThrow();await expect(ledger.grantOnce(reserve)).rejects.toThrow();
 });
 it('commits or releases a hold only once and detects journal tampering at the database boundary',async()=>{
  const actor=await user();await ledger.grantOnce(actor.address);const h=await ledger.transaction(tx=>ledger.hold(actor.userId,'VND','125000','commit:'+actor.userId,tx));
  await ledger.transaction(tx=>ledger.commitHold(h.id,'deposit:'+actor.userId,tx));await ledger.transaction(tx=>ledger.commitHold(h.id,'deposit:'+actor.userId,tx));expect((await ledger.accounts(actor))[0]).toMatchObject({bookedMinor:'375000',heldMinor:'0'});
  await expect(ledger.transaction(tx=>ledger.releaseHold(h.id,tx))).rejects.toThrow();
  await expect(db.fiatPosting.updateMany({data:{amountMinor:'1'}})).rejects.toThrow();
 });
 it('does not enable user reads when the feature is off',async()=>{
  const actor=await user(),disabled=new FiatLedgerService(db,{simulation:{enabled:false,reserveAddress:reserve}} as AppConfig,new SimulationRecoveryJournal(directory));await expect(disabled.accounts(actor)).rejects.toThrow();
 });
 it('enforces the account owner/system XOR even when both fields are null',async()=>{await expect(db.fiatAccount.create({data:{id:crypto.randomUUID(),currency:'VND'}})).rejects.toThrow();});

});

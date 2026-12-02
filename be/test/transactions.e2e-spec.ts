import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { Account, Asset, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { PrismaClient } from '../src/generated/prisma/client';
import { assertLocalTestDatabase } from './helpers/local-database';
import { IntentRepository } from '../src/blockchain/intent-repository';
import { TransactionIntentsService } from '../src/blockchain/transaction-intents.service';
import type { ChainResult, GatewayPort } from '../src/blockchain/stellar-gateway';
config({path:resolve(__dirname,'../../.env'),quiet:true});
const schema=`tourpay_test_${randomUUID().replaceAll('-','')}`;
const url=assertLocalTestDatabase(process.env.DATABASE_URL ?? '');url.searchParams.set('schema',schema);
const pool=new Pool({connectionString:url.toString(),connectionTimeoutMillis:5000});
const db=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString(),connectionTimeoutMillis:5000},{schema})});
let created=false;
const recipient=Keypair.random().publicKey();
const make=(actor:string,amount='1')=>new TransactionBuilder(new Account(actor,'1'),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(Operation.payment({destination:recipient,asset:Asset.native(),amount})).setTimeout(180).build();
function fixture() {
  const key=Keypair.random(),token=randomBytes(32).toString('hex');
  const chain=new Map<string,ChainResult>();
  const broadcasts:string[]=[];
  const control={timeout:false,prepared:0};
  const gateway:GatewayPort={prepare:async actor=>{control.prepared++;return make(actor);},broadcast:async tx=>{broadcasts.push(Buffer.from(tx.hash()).toString('hex'));if(control.timeout) throw new Error('timeout after network accepted');},result:async hash=>chain.get(hash) ?? {status:'NOT_FOUND'}};
  const repository=new IntentRepository(db);
  const service=new TransactionIntentsService(repository,gateway);
  const input={actor:key.publicKey(),clientRequestId:randomUUID(),action:{action:'DEMO_TRANSFER' as const,input:{recipient,amountAtomic:'10000000'}}};
  const sign=(xdr:string)=>{const tx=TransactionBuilder.fromXDR(xdr,Networks.TESTNET);tx.sign(key);return tx.toXDR();};
  return {key,token,chain,broadcasts,control,gateway,repository,service,input,sign};
}
describe('transaction intents persisted in PostgreSQL',()=>{
  it('abandons an unbroadcast intent, frees the wallet, and blocks a late signed submission of that intent',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey()),signed=f.sign(prepared.unsignedXdr);
    expect(await f.service.abandon(prepared.intentId,f.token,f.key.publicKey())).toMatchObject({status:'CANCELLED',txHash:null});
    expect((await f.service.abandon(prepared.intentId,f.token,f.key.publicKey())).status).toBe('CANCELLED');
    expect((await f.service.submit(prepared.intentId,signed,f.token,f.key.publicKey())).status).toBe('CANCELLED');expect(f.broadcasts).toHaveLength(0);expect((await f.repository.findById(prepared.intentId))?.unsignedXdr).toBe(prepared.unsignedXdr);
    const next=await f.service.prepare({...f.input,clientRequestId:randomUUID()},randomBytes(32).toString('hex'),f.key.publicKey());expect(next.intentId).not.toBe(prepared.intentId);
  });
  it('requires the owner session and exact capability to abandon a prepared intent',async()=>{
    const f=fixture(),p=await f.service.prepare(f.input,f.token,f.key.publicKey());
    await expect(f.service.abandon(p.intentId,randomBytes(32).toString('hex'),f.key.publicKey())).rejects.toThrow(/access token/);
    await expect(f.service.abandon(p.intentId,f.token,Keypair.random().publicKey())).rejects.toThrow(/another wallet/);
    expect((await f.repository.findById(p.intentId))?.status).toBe('PREPARED');
  });
  it.each(['SUBMITTED','PENDING','UNKNOWN'] as const)('does not abandon a broadcast intent with status %s',async status=>{
    const f=fixture(),p=await f.service.prepare(f.input,f.token,f.key.publicKey());await f.repository.markBroadcast(p.intentId,f.sign(p.unsignedXdr));await db.transactionIntent.update({where:{id:p.intentId},data:{status}});
    await expect(f.service.abandon(p.intentId,f.token,f.key.publicKey())).rejects.toThrow();expect((await f.repository.findById(p.intentId))?.status).toBe(status);
  });
  it('makes concurrent abandon and submit mutually exclusive and never revives a cancelled intent',async()=>{
    const f=fixture(),p=await f.service.prepare(f.input,f.token,f.key.publicKey());await Promise.allSettled([f.service.abandon(p.intentId,f.token,f.key.publicKey()),f.service.submit(p.intentId,f.sign(p.unsignedXdr),f.token,f.key.publicKey())]);
    const row=await f.repository.findById(p.intentId);expect(['CANCELLED','PENDING']).toContain(row?.status);expect(f.broadcasts.length).toBe(row?.status==='CANCELLED'?0:1);
    if(row?.status==='CANCELLED'){await f.repository.update(p.intentId,{status:'UNKNOWN'});expect((await f.repository.findById(p.intentId))?.status).toBe('CANCELLED');}
  });
  beforeAll(async()=>{
    await pool.query(`CREATE SCHEMA "${schema}"`);created=true;
    execFileSync(process.execPath,[require.resolve('prisma/build/index.js'),'migrate','deploy'],{cwd:resolve(__dirname,'..'),env:{...process.env,DATABASE_URL:url.toString()},stdio:'pipe',timeout:30000});
    await db.$connect();
  },45000);
  afterAll(async()=>{try{await db.$disconnect();if(created && /^tourpay_test_[a-f0-9]{32}$/.test(schema)) await pool.query(`DROP SCHEMA "${schema}" CASCADE`);}finally{await pool.end();}});
  it('prepares once for the same idempotency key and content',async()=>{
    const f=fixture(),first=await f.service.prepare(f.input,f.token,f.key.publicKey()),second=await f.service.prepare(f.input,f.token,f.key.publicKey());
    expect(second).toEqual(first);expect(f.control.prepared).toBe(1);
    expect((await f.repository.findById(first.intentId))?.txHash).toMatch(/^[a-f0-9]{64}$/);
  });
  it('rejects idempotency key reuse with different content or access token',async()=>{
    const f=fixture();await f.service.prepare(f.input,f.token,f.key.publicKey());
    await expect(f.service.prepare({...f.input,action:{action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'20000000'}}},f.token,f.key.publicKey())).rejects.toThrow(/different content/);
    await expect(f.service.prepare(f.input,randomBytes(32).toString('hex'),f.key.publicKey())).rejects.toThrow(/access token/);
  });
  it('rejects a valid signature on a changed transaction before broadcast',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey()),changed=make(f.key.publicKey(),'2');changed.sign(f.key);
    await expect(f.service.submit(prepared.intentId,changed.toXDR(),f.token,f.key.publicKey())).rejects.toThrow(/does not match/);expect(f.broadcasts).toHaveLength(0);
  });
  it('persists the hash before sending and retries only the same intent',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey()),signed=f.sign(prepared.unsignedXdr);
    const first=await f.service.submit(prepared.intentId,signed,f.token,f.key.publicKey());
    expect(first.status).toBe('PENDING');expect(first.txHash).toBe(f.broadcasts[0]);
    await f.service.submit(prepared.intentId,signed,f.token,f.key.publicKey());expect(f.broadcasts).toHaveLength(1);
    await expect(f.service.prepare({...f.input,clientRequestId:randomUUID()},randomBytes(32).toString('hex'),f.key.publicKey())).rejects.toThrow(/unfinished/);
  });
  it('recovers a network-accepted timeout after backend service restart without resending',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey());f.control.timeout=true;
    const first=await f.service.submit(prepared.intentId,f.sign(prepared.unsignedXdr),f.token,f.key.publicKey());expect(first.status).toBe('UNKNOWN');
    f.chain.set(first.txHash!,{status:'SUCCESS',ledger:'12000'});
    const restarted=new TransactionIntentsService(new IntentRepository(db),f.gateway);
    expect((await restarted.reconcile(prepared.intentId,f.token,f.key.publicKey())).status).toBe('SUCCESS');
    expect(f.broadcasts).toHaveLength(1);expect((await f.repository.findById(prepared.intentId))?.confirmedLedger).toBe(12000n);
  });
  it('does not call an unconfirmed transaction failed merely because it expired',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey());f.control.timeout=true;
    await f.service.submit(prepared.intentId,f.sign(prepared.unsignedXdr),f.token,f.key.publicKey());
    await db.transactionIntent.update({where:{id:prepared.intentId},data:{expiresAt:new Date(Date.now()-1000)}});
    expect((await f.service.reconcile(prepared.intentId,f.token,f.key.publicKey())).status).toBe('UNKNOWN');
  });
  it('blocks a never-submitted expired intent',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey());
    await db.transactionIntent.update({where:{id:prepared.intentId},data:{expiresAt:new Date(Date.now()-1000)}});
    expect((await f.service.submit(prepared.intentId,f.sign(prepared.unsignedXdr),f.token,f.key.publicKey())).status).toBe('EXPIRED');expect(f.broadcasts).toHaveLength(0);
  });
  it('does not claim or broadcast a signed envelope within thirty seconds of expiry',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey());
    await db.transactionIntent.update({where:{id:prepared.intentId},data:{expiresAt:new Date(Date.now()+1000)}});
    await expect(f.service.submit(prepared.intentId,f.sign(prepared.unsignedXdr),f.token,f.key.publicKey())).rejects.toThrow(/too close to expiry/i);
    expect(f.broadcasts).toHaveLength(0);expect((await f.repository.findById(prepared.intentId))?.broadcastAt).toBeNull();
  });
  it('retains the original unbroadcast intent when fresh preflight detects stale resources',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey());
    f.gateway.preflight=async()=>{throw new Error('Prepared transaction stale');};
    await expect(f.service.submit(prepared.intentId,f.sign(prepared.unsignedXdr),f.token,f.key.publicKey())).rejects.toThrow(/stale/i);
    const row=await f.repository.findById(prepared.intentId);expect(row?.status).toBe('PREPARED');expect(row?.broadcastAt).toBeNull();expect(f.broadcasts).toHaveLength(0);
  });
  it('retains a specific RPC rejection while reconciling and still accepts later chain proof',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey());
    f.gateway.broadcast=async()=>{throw Object.assign(new Error('RPC rejection'),{code:'RPC_TX_TOO_LATE'});};
    const view=await f.service.submit(prepared.intentId,f.sign(prepared.unsignedXdr),f.token,f.key.publicKey());expect(view).toMatchObject({status:'UNKNOWN',errorCode:'RPC_TX_TOO_LATE'});
    f.chain.set(view.txHash!,{status:'SUCCESS',ledger:'12000'});expect((await f.service.reconcile(prepared.intentId,f.token,f.key.publicKey())).status).toBe('SUCCESS');
  });
  it('allows only one concurrent active intent for a wallet',async()=>{
    const f=fixture();const results=await Promise.allSettled([f.service.prepare(f.input,f.token,f.key.publicKey()),f.service.prepare({...f.input,clientRequestId:randomUUID()},randomBytes(32).toString('hex'),f.key.publicKey())]);
    expect(results.filter(row=>row.status==='fulfilled')).toHaveLength(1);
    expect(await db.transactionIntent.count({where:{user:{walletAddress:f.key.publicKey()},status:'PREPARED'}})).toBe(1);
  });
  it('claims broadcast once when two submit requests arrive together',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey()),signed=f.sign(prepared.unsignedXdr);
    await Promise.all([f.service.submit(prepared.intentId,signed,f.token,f.key.publicKey()),f.service.submit(prepared.intentId,signed,f.token,f.key.publicKey())]);
    expect(f.broadcasts).toHaveLength(1);
  });
  it('durably stores a verified signed envelope and recovers a crash before send',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey()),signed=f.sign(prepared.unsignedXdr);
    await f.repository.markBroadcast(prepared.intentId,signed);
    const row=await f.repository.findById(prepared.intentId);
    expect(row?.signedXdr).toBe(signed);
    await db.transactionIntent.update({where:{id:prepared.intentId},data:{lastBroadcastAt:new Date(Date.now()-20000)}});
    const restarted=new TransactionIntentsService(new IntentRepository(db),f.gateway);
    await restarted.reconcile(prepared.intentId,f.token,f.key.publicKey());
    expect(f.broadcasts).toEqual([row?.txHash]);
  });
  it('resolves an expired missing hash only with complete history covering the submission window',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey());f.control.timeout=true;
    await f.service.submit(prepared.intentId,f.sign(prepared.unsignedXdr),f.token,f.key.publicKey());
    const row=await db.transactionIntent.update({where:{id:prepared.intentId},data:{expiresAt:new Date(Date.now()-60000)}});
    f.chain.set(row.txHash!,{status:'NOT_FOUND',oldestLedgerCloseTime:Math.floor(row.createdAt.getTime()/1000)-120,latestLedgerCloseTime:Math.floor(Date.now()/1000)});
    expect((await f.service.reconcile(prepared.intentId,f.token,f.key.publicKey())).status).toBe('EXPIRED');
  });
  it('keeps the accepted retry state instead of restoring a stale UNKNOWN state',async()=>{
    const f=fixture(),prepared=await f.service.prepare(f.input,f.token,f.key.publicKey());f.control.timeout=true;
    await f.service.submit(prepared.intentId,f.sign(prepared.unsignedXdr),f.token,f.key.publicKey());f.control.timeout=false;
    await db.transactionIntent.update({where:{id:prepared.intentId},data:{lastBroadcastAt:new Date(Date.now()-20000)}});
    expect((await f.service.reconcile(prepared.intentId,f.token,f.key.publicKey())).status).toBe('PENDING');
  });
 it('atomically retains verified RPC event metadata with SUCCESS for later replay',async()=>{const f=fixture(),p=await f.service.prepare(f.input,f.token,f.key.publicKey());await f.service.submit(p.intentId,f.sign(p.unsignedXdr),f.token,f.key.publicKey());const row=(await f.repository.findById(p.intentId))!;f.chain.set(row.txHash!,{status:'SUCCESS',ledger:'100',eventSnapshot:['verified-event-xdr']} as ChainResult);await f.service.reconcileRow(row);expect((await f.repository.findById(p.intentId))?.verifiedEventsXdr).toEqual(['verified-event-xdr']);});
});

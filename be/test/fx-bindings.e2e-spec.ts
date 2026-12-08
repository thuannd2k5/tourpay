import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {Account,Keypair,Networks,TransactionBuilder} from '@stellar/stellar-sdk';
import {IntentRepository} from '../src/blockchain/intent-repository';
import {requestCall} from '../src/blockchain/request-call';
import type {ChainAction,FxScope,RequestView} from '@tourpay/shared-types';
import {FxQuotesService} from '../src/modules/fx/fx-quotes.service';
import {FxBindingService} from '../src/modules/fx/fx-binding.service';
import {testDatabase as fxDatabase} from './helpers/test-database';
import {TripsService} from '../src/modules/trips/trips.service';
import {FundReader} from '../src/blockchain/fund-reader';
const f=fxDatabase(),db=f.db;let quotes:FxQuotesService,bindings:FxBindingService;
const contractId='CB4FRAPOQGMPP7VNJZ2QWHYRFPB5HPAGITQSTREDI7FMOWYGNUO3I4LZ';
const sacId='CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
async function fixture(){const address=Keypair.random().publicKey(),u=await db.user.create({data:{walletAddress:address}}),actor={userId:u.id,address};const trip=await db.trip.create({data:{name:'FX',ownerId:u.id,fundId:'1',contractId}});const quote=await quotes.create(actor,{clientRequestId:randomUUID(),purpose:'SPEND',currency:'THB',localMinor:'10500'});const scope:FxScope={kind:'REQUEST',network:'testnet',contractId,tripId:trip.id,fundId:'1',requestId:'8',requestVersion:1};const action:ChainAction={action:'CREATE_REQUEST',input:{tripId:trip.id,fundId:'1',contractId,requestId:'8',request:{recipient:Keypair.random().publicKey(),amountAtomic:'30000000',memo:'Ăn uống',allocations:[{memberAddress:address,amountAtomic:'30000000'}]}}};return {actor,scope,action,quote};}
function request(action:ChainAction,creatorAddress:string):RequestView{if(!('request'in action.input))throw Error('request');return {id:'8',fundId:'1',creatorAddress,token:sacId,version:1,state:'PENDING',input:action.input.request,approvalAddresses:[],createdAt:'1',expiresAt:'10000',paidAt:null,reason:null,expenseId:null,kind:'DIRECT'};}
async function accept(x:Awaited<ReturnType<typeof fixture>>,b:Awaited<ReturnType<FxBindingService['bind']>>,status:'PREPARED'|'SUCCESS'='PREPARED'){
 const tx=new TransactionBuilder(new Account(x.actor.address,'1'),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(requestCall(x.actor.address,b.boundAction as import('@tourpay/shared-types').RequestAction)).setTimeout(180).build();
 const row=await new IntentRepository(db).create({actor:x.actor.address,clientRequestId:randomUUID(),capabilityHash:'a'.repeat(64),payloadHash:'b'.repeat(64),unsignedXdr:tx.toXDR(),txHash:Buffer.from(tx.hash()).toString('hex'),expiresAt:new Date(Date.now()+180000),action:b.boundAction.action,actionInput:b.boundAction.input as never,tripId:x.scope.kind==='REQUEST'?x.scope.tripId:undefined,fxBindingId:b.id});
 if(status==='SUCCESS')await db.transactionIntent.update({where:{id:row.id},data:{status:'SUCCESS',confirmedLedger:100n}});return row;
}
describe('draft FX snapshots and chain metadata verification',()=>{
 beforeAll(async()=>{await f.start();quotes=new FxQuotesService(db);await quotes.onModuleInit();const reader={deployment:()=>({sacId,contractId,contractVersion:6})} as FundReader;bindings=new FxBindingService(db,quotes,new TripsService(db),reader);},45000);afterAll(()=>f.stop());
 it('binds once, allows exact retries and verifies only matching on-chain content',async()=>{
  const x=await fixture(),b=await bindings.bind(x.actor,x.quote.id,x.scope,x.action),again=await bindings.bind(x.actor,x.quote.id,x.scope,x.action);expect(again.id).toBe(b.id);
  await accept(x,b,'SUCCESS');const chain=request(b.boundAction,x.actor.address);expect(await bindings.verifyRequestMetadata(x.scope,chain)).toMatchObject({status:'VERIFIED',digest:b.digest});
  const changed=structuredClone(chain);changed.input.recipient=x.actor.address;expect(await bindings.verifyRequestMetadata(x.scope,changed)).toEqual({status:'MISMATCH'});
  expect(await bindings.verifyRequestMetadata({...x.scope,fundId:'2'},chain)).toEqual({status:'MISMATCH'});
  const lost=structuredClone(chain);lost.input.memo='Ăn uống';expect(await bindings.verifyRequestMetadata(x.scope,lost)).toEqual({status:'MISMATCH'});
  await expect(bindings.bind(x.actor,x.quote.id,x.scope,{...x.action,input:{...x.action.input,requestId:'9'}} as ChainAction)).rejects.toThrow();
 });
 it('does not fabricate FX for old requests and reports unknown markers as missing',async()=>{
  const x=await fixture(),chain=request(x.action,x.actor.address);expect(await bindings.verifyRequestMetadata(x.scope,chain)).toEqual({status:'NONE'});
  chain.input.memo+='\n[FX1:'+'a'.repeat(64)+']';expect(await bindings.verifyRequestMetadata(x.scope,chain)).toEqual({status:'MISSING'});
 });
 it('denies a foreign trip and atomically assigns a quote to only one binding',async()=>{
  const a=await fixture(),b=await fixture();await expect(bindings.bind(b.actor,b.quote.id,a.scope,a.action)).rejects.toThrow();
  const results=await Promise.all([bindings.bind(a.actor,a.quote.id,a.scope,a.action),bindings.bind(a.actor,a.quote.id,a.scope,a.action)]);expect(results[0].id).toBe(results[1].id);expect(await db.fxBinding.count({where:{quoteId:a.quote.id}})).toBe(1);
 });
 it('does not let an unaccepted draft or another creator poison a plain request',async()=>{
  const x=await fixture(),b=await bindings.bind(x.actor,x.quote.id,x.scope,x.action);
  const plain=request(x.action,x.actor.address);expect(await bindings.verifyRequestMetadata(x.scope,plain)).toEqual({status:'NONE'});
  await accept(x,b,'SUCCESS');
  plain.creatorAddress=Keypair.random().publicKey();expect(await bindings.verifyRequestMetadata(x.scope,plain)).toEqual({status:'NONE'});
 });
 it('does not verify a draft published after expiry without timely acceptance',async()=>{
  const x=await fixture(),b=await bindings.bind(x.actor,x.quote.id,x.scope,x.action);
  expect(await bindings.verifyRequestMetadata(x.scope,request(b.boundAction,x.actor.address))).toEqual({status:'MISMATCH'});
 });
 it('does not treat an abandoned or failed FX attempt as a chain-effective version',async()=>{
  for(const status of ['CANCELLED','FAILED','EXPIRED'] as const){const x=await fixture(),b=await bindings.bind(x.actor,x.quote.id,x.scope,x.action),intent=await accept(x,b);await db.transactionIntent.update({where:{id:intent.id},data:{status}});expect(await bindings.verifyRequestMetadata(x.scope,request(x.action,x.actor.address))).toEqual({status:'NONE'});}
 });
 it('cannot verify revised direct metadata against a QR or reimbursement identity',async()=>{
  const x=await fixture(),a=x.action;if(a.action!=='CREATE_REQUEST'||x.scope.kind!=='REQUEST')throw Error('request');
  const revision={action:'REVISE_REQUEST' as const,input:{...a.input,expectedVersion:1}},scope={...x.scope,requestVersion:2};
  // The RPC port returns authoritative kind for the existing version.
  const reader={deployment:()=>({sacId,contractId,contractVersion:6}),read:async()=>({memberAddresses:[x.actor.address]}),query:async()=>({value:{kind:'QR'},ledger:1})} as unknown as FundReader;
  const service=new FxBindingService(db,quotes,new TripsService(db),reader);
  await expect(service.bind(x.actor,x.quote.id,scope,revision)).rejects.toThrow();
 });
 it('keeps FX reimbursement creation disabled until immutable reopen semantics are implemented',async()=>{
  const x=await fixture(),a=x.action;if(a.action!=='CREATE_REQUEST')throw Error('request');
  const action:ChainAction={action:'CREATE_REIMBURSEMENT_REQUEST',input:{...a.input,expenseId:'8',proofHash:'a'.repeat(64),request:{...a.input.request,recipient:x.actor.address}}};
  await expect(bindings.bind(x.actor,x.quote.id,x.scope,action)).rejects.toThrow(/hoàn ứng|chưa bật/);
 });
});
